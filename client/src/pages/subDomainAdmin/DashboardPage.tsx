import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FileText,
  Users,
  Eye,
  Plus,
  MoreHorizontal,
  Edit,
  ExternalLink,
  Clock,
  FileEdit,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  useGetDashboardStatsQuery,
  useGetAllTeamUsersQuery,
  useGetTeamSettingsQuery,
  type DashboardRecentPost,
  type TeamUser,
} from "@/state/api/teamApi";
import { getImageUrl } from "@/lib/utils";

export default function DashboardPage() {
  const { data: statsData, isLoading: isLoadingStats } =
    useGetDashboardStatsQuery();
  const { data: usersData, isLoading: isLoadingUsers } =
    useGetAllTeamUsersQuery();
  const { data: teamData } = useGetTeamSettingsQuery();

  const isLoading = isLoadingStats || isLoadingUsers;

  const teamStats = statsData?.stats || {
    totalPosts: 0,
    totalUsers: 0,
    totalDrafts: 0,
    totalViews: 0,
  };

  const recentPosts = statsData?.recentPosts || [];
  const teamMembers = usersData?.users || [];
  const teamName = teamData?.team?.name || "Team";

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60)
    );

    if (diffInHours < 24) {
      return `${Math.max(0, diffInHours)}h ago`;
    }
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  };

  const getStatusBadge = (published: boolean) => {
    return (
      <Badge variant={published ? "default" : "secondary"}>
        {published ? "Published" : "Draft"}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-balance">
          Welcome to {teamName} Blog
        </h1>
        <p className="text-muted-foreground text-balance">
          Manage your team's content, track performance, and collaborate on
          amazing stories.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Published Posts
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.totalPosts}</div>
            <p className="text-xs text-muted-foreground">Live articles</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.totalUsers}</div>
            <p className="text-xs text-muted-foreground">Active members</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Drafts</CardTitle>
            <FileEdit className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {teamStats.totalDrafts.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">Unpublished drafts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Views</CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {teamStats.totalViews.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              Tracked via DynamoDB
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Posts */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Posts</CardTitle>
                <CardDescription>Your team's latest content</CardDescription>
              </div>
              <Button asChild>
                <Link to="/write">
                  <Plus className="h-4 w-4 mr-2" />
                  New Post
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentPosts.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No posts yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Get started by creating your first blog post.
                  </p>
                  <Button asChild>
                    <Link to="/write">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Your First Post
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Desktop Table */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Title</TableHead>
                          <TableHead>Author</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Last Edited</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recentPosts.map((post: DashboardRecentPost) => (
                          <TableRow key={post.id}>
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-medium text-balance">
                                  {post.title}
                                </div>
                                <div className="flex items-center text-xs text-muted-foreground">
                                  <span>{post._count.likes} likes</span>
                                  <span className="mx-2">•</span>
                                  <Clock className="h-3 w-3 mr-1" />
                                  {post.readTime || "1 min read"}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Avatar className="h-6 w-6">
                                  <AvatarImage
                                    src={
                                      getImageUrl(post.author?.image) ||
                                      "/placeholder.svg"
                                    }
                                    alt={post.author?.fullName}
                                  />
                                  <AvatarFallback>
                                    {post.author?.fullName
                                      ?.split(" ")
                                      .map((n: string) => n[0])
                                      .join("")}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-sm">
                                  {post.author?.fullName}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {getStatusBadge(post.published)}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {formatDate(post.updatedAt)}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem asChild>
                                    <Link to={`/write?slug=${post.slug}`}>
                                      <Edit className="h-4 w-4 mr-2" />
                                      Edit
                                    </Link>
                                  </DropdownMenuItem>
                                  {post.published && (
                                    <DropdownMenuItem asChild>
                                      <Link to={`/blog/${post.slug}`}>
                                        <ExternalLink className="h-4 w-4 mr-2" />
                                        View
                                      </Link>
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-4">
                    {recentPosts.map((post: DashboardRecentPost) => (
                      <Card key={post.id}>
                        <CardContent className="pt-4">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between">
                              <h3 className="font-medium text-balance leading-tight">
                                {post.title}
                              </h3>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem asChild>
                                    <Link to={`/write?slug=${post.slug}`}>
                                      <Edit className="h-4 w-4 mr-2" />
                                      Edit
                                    </Link>
                                  </DropdownMenuItem>
                                  {post.published && (
                                    <DropdownMenuItem asChild>
                                      <Link to={`/blog/${post.slug}`}>
                                        <ExternalLink className="h-4 w-4 mr-2" />
                                        View
                                      </Link>
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>

                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <Avatar className="h-6 w-6">
                                  <AvatarImage
                                    src={
                                      getImageUrl(post.author?.image) ||
                                      "/placeholder.svg"
                                    }
                                    alt={post.author?.fullName}
                                  />
                                  <AvatarFallback>
                                    {post.author?.fullName
                                      ?.split(" ")
                                      .map((n: string) => n[0])
                                      .join("")}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-sm text-muted-foreground">
                                  {post.author?.fullName}
                                </span>
                              </div>
                              {getStatusBadge(post.published)}
                            </div>

                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{post._count.likes} likes</span>
                              <span>{formatDate(post.updatedAt)}</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <div className="pt-4 border-t">
                    <Button
                      variant="outline"
                      asChild
                      className="w-full bg-transparent"
                    >
                      <Link to="/my-posts">View All Posts</Link>
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Team Members</CardTitle>
              <Button variant="outline" size="sm" asChild>
                <Link to="/admin/team">
                  <Users className="h-4 w-4 mr-2" />
                  Manage
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {teamMembers.map((member: TeamUser) => (
                  <div key={member.id} className="flex items-center space-x-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={getImageUrl(member.image) || "/placeholder.svg"}
                        alt={member.fullName}
                      />
                      <AvatarFallback>
                        {member.fullName
                          ?.split(" ")
                          .map((n: string) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {member.fullName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member.role}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
