import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bookmark, Search, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import {
  useGetBookmarksQuery,
  useBookmarkPostMutation,
  type BookmarkItem,
} from "@/state/api/postApi";
import { Link } from "react-router-dom";
import Loading from "@/components/custom/Loading";
import { getImageUrl } from "@/lib/utils";

export default function UserBookmarksPage() {
  const { data: bookmarksData, isLoading } = useGetBookmarksQuery();
  const [toggleBookmark] = useBookmarkPostMutation();
  const [searchQuery, setSearchQuery] = useState("");

  const bookmarks = bookmarksData?.bookmarks || [];
  const filteredBookmarks = bookmarks.filter(
    (bookmark: BookmarkItem) =>
      bookmark.post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      bookmark.post.author.fullName
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
  );

  const handleRemoveBookmark = async (postId: string) => {
    try {
      await toggleBookmark({ postId }).unwrap();
      toast.success("Bookmark removed");
    } catch {
      toast.error("Failed to remove bookmark");
    }
  };

  return (
    <div className="min-h-screen flex justify-center p-6">
      <div className="w-full max-w-3xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">My Bookmarks</h1>
          <p className="text-muted-foreground">
            Save and organize your favorite blog posts
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search bookmarks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Bookmarks List */}
        {isLoading ? (
          <Loading message="Loading bookmarks..." />
        ) : filteredBookmarks.length > 0 ? (
          <div className="space-y-4">
            {filteredBookmarks.map((bookmark: BookmarkItem) => (
              <Card
                key={bookmark.id}
                className="hover:shadow-md transition-shadow"
              >
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <Link to={`/blog/${bookmark.post.slug}`}>
                          <h3 className="font-semibold text-lg hover:text-primary cursor-pointer">
                            {bookmark.post.title}
                          </h3>
                        </Link>
                        {bookmark.post.tags?.[0] && (
                          <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
                            {bookmark.post.tags[0]}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {bookmark.post.excerpt}
                      </p>
                      <div className="flex items-center gap-2 pt-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage
                            src={
                              getImageUrl(bookmark.post.author?.image) ||
                              "/placeholder.svg"
                            }
                            alt={bookmark.post.author?.fullName}
                          />
                          <AvatarFallback>
                            {bookmark.post.author?.fullName?.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm text-muted-foreground">
                          {bookmark.post.author?.fullName} • Saved{" "}
                          {new Date(bookmark.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" asChild>
                        <Link to={`/blog/${bookmark.post.slug}`}>
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveBookmark(bookmark.postId)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="pt-12 pb-12 text-center">
              <Bookmark className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="font-semibold mb-2">No bookmarks yet</h3>
              <p className="text-muted-foreground">
                Start bookmarking posts to save them for later
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
