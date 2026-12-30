import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Edit, Trash2, Calendar, FileText, Send } from "lucide-react";
import { toast } from "sonner";
import {
  useGetMyDraftsQuery,
  useDeletePostMutation,
  usePublishDraftMutation,
  type MyPostItem,
} from "@/state/api/postApi";
import { Link } from "react-router-dom";
import Loading from "@/components/custom/Loading";

export default function UserDraftsPage() {
  const { data: draftsData, isLoading } = useGetMyDraftsQuery();
  const [deletePost] = useDeletePostMutation();
  const [publishDraft, { isLoading: isPublishing }] = usePublishDraftMutation();

  const drafts = draftsData?.drafts || [];
  const [searchQuery, setSearchQuery] = useState("");
  const filteredDrafts = drafts.filter(
    (draft: MyPostItem) =>
      draft.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (draft.excerpt || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePublishDraft = async (slug: string) => {
    try {
      await publishDraft(slug).unwrap();
      toast.success("Draft published successfully");
    } catch {
      toast.error("Failed to publish draft");
    }
  };

  const handleDeleteDraft = async (slug: string) => {
    try {
      await deletePost(slug).unwrap();
      toast.success("Draft deleted successfully");
    } catch {
      toast.error("Failed to delete draft");
    }
  };

  return (
    <div className="min-h-screen flex justify-center p-6">
      <div className="w-full max-w-3xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">My Drafts</h1>
            <p className="text-muted-foreground">
              Continue editing your draft posts
            </p>
          </div>
          <Button asChild>
            <Link to="/write">Create New Draft</Link>
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search drafts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {isLoading ? (
          <Loading message="Loading drafts..." />
        ) : filteredDrafts.length > 0 ? (
          <div className="space-y-4">
            {filteredDrafts.map((draft: MyPostItem) => (
              <Card
                key={draft.id}
                className="hover:shadow-md transition-shadow border-amber-200 dark:border-amber-800"
              >
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <h3 className="font-semibold text-lg">{draft.title}</h3>
                        <span className="text-xs bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 px-2 py-1 rounded">
                          Draft
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {draft.excerpt}
                      </p>
                      <div className="flex items-center gap-1 pt-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        Last saved:{" "}
                        {new Date(draft.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/write?slug=${draft.slug}`}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        disabled={isPublishing}
                        onClick={() => handlePublishDraft(draft.slug)}
                      >
                        <Send className="h-4 w-4 mr-2" />
                        Publish
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteDraft(draft.slug)}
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
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="font-semibold mb-2">No drafts yet</h3>
              <p className="text-muted-foreground mb-4">
                Start writing a new post and save it as a draft
              </p>
              <Button asChild>
                <Link to="/write">Create New Draft</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
