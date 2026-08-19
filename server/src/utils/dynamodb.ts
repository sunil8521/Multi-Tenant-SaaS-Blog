import { PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamoDb, TABLES } from "../config/dynamodb.js";

/**
 * Track a post view event in DynamoDB.
 *
 * Table schema (post-views):
 *   PK: postId (String)   — Partition Key
 *   SK: viewedAt (String) — Sort Key (ISO timestamp + random suffix for uniqueness)
 *
 * This gives us:
 *   - Fast writes for every view event
 *   - Efficient queries by postId to get all views or count
 *   - Time-sorted view history per post
 */
export const trackPostView = async (data: {
  postId: string;
  teamId: string;
  viewerIp?: string | undefined;
  userAgent?: string | undefined;
}) => {
  const now = new Date().toISOString();
  const uniqueSuffix = Math.random().toString(36).substring(2, 8);

  const command = new PutCommand({
    TableName: TABLES.POST_VIEWS,
    Item: {
      postId: data.postId,
      viewedAt: `${now}#${uniqueSuffix}`, // Sort key with uniqueness
      teamId: data.teamId,
      viewerIp: data.viewerIp || "unknown",
      userAgent: data.userAgent || "unknown",
      ttl: Math.floor(Date.now() / 1000) + 90 * 24 * 60 * 60, // Auto-expire after 90 days
    },
  });

  try {
    await dynamoDb.send(command);
    console.log(`📊 Tracked view for post: ${data.postId}`);
  } catch (error) {
    // Fire-and-forget: don't crash the app if analytics fail
    console.error("❌ Failed to track post view:", error);
  }
};

/**
 * Get total view count for a specific post.
 * Uses a DynamoDB Query on the partition key (postId).
 */
export const getPostViewCount = async (postId: string): Promise<number> => {
  try {
    const command = new QueryCommand({
      TableName: TABLES.POST_VIEWS,
      KeyConditionExpression: "postId = :pid",
      ExpressionAttributeValues: {
        ":pid": postId,
      },
      Select: "COUNT",
    });

    const result = await dynamoDb.send(command);
    return result.Count || 0;
  } catch (error) {
    console.error("❌ Failed to get post view count:", error);
    return 0;
  }
};

/**
 * Get view analytics for a post: total views, views in last 24h, last 7d.
 */
export const getPostAnalytics = async (postId: string) => {
  try {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

    // Total views
    const totalCmd = new QueryCommand({
      TableName: TABLES.POST_VIEWS,
      KeyConditionExpression: "postId = :pid",
      ExpressionAttributeValues: { ":pid": postId },
      Select: "COUNT",
    });

    // Views in last 24 hours
    const last24hCmd = new QueryCommand({
      TableName: TABLES.POST_VIEWS,
      KeyConditionExpression: "postId = :pid AND viewedAt >= :since",
      ExpressionAttributeValues: {
        ":pid": postId,
        ":since": last24h,
      },
      Select: "COUNT",
    });

    // Views in last 7 days
    const last7dCmd = new QueryCommand({
      TableName: TABLES.POST_VIEWS,
      KeyConditionExpression: "postId = :pid AND viewedAt >= :since",
      ExpressionAttributeValues: {
        ":pid": postId,
        ":since": last7d,
      },
      Select: "COUNT",
    });

    const [totalResult, last24hResult, last7dResult] = await Promise.all([
      dynamoDb.send(totalCmd),
      dynamoDb.send(last24hCmd),
      dynamoDb.send(last7dCmd),
    ]);

    return {
      totalViews: totalResult.Count || 0,
      viewsLast24h: last24hResult.Count || 0,
      viewsLast7d: last7dResult.Count || 0,
    };
  } catch (error) {
    console.error("❌ Failed to get post analytics:", error);
    return { totalViews: 0, viewsLast24h: 0, viewsLast7d: 0 };
  }
};

/**
 * Get view analytics for all posts in a team.
 * Uses the teamId GSI to query across posts.
 */
export const getTeamAnalytics = async (teamId: string) => {
  try {
    const command = new QueryCommand({
      TableName: TABLES.POST_VIEWS,
      IndexName: "teamId-viewedAt-index", // GSI: teamId (PK) + viewedAt (SK)
      KeyConditionExpression: "teamId = :tid",
      ExpressionAttributeValues: {
        ":tid": teamId,
      },
      Select: "COUNT",
    });

    const result = await dynamoDb.send(command);
    return {
      totalTeamViews: result.Count || 0,
    };
  } catch (error) {
    console.error("❌ Failed to get team analytics:", error);
    return { totalTeamViews: 0 };
  }
};
