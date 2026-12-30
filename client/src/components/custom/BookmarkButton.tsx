import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Bookmark } from "lucide-react";
import { useBookmarkPostMutation } from "@/state/api/postApi";
import { useAppSelector } from "@/state/hook";
import { toast } from "sonner";

const BookmarkButton = ({
  postId,
  isMarked = false,
}: {
  postId: string | undefined;
  isMarked?: boolean;
}) => {
  const [isBookmarked, setIsBookmarked] = useState<boolean>(isMarked);
  const [bookmarkPost, { isLoading }] = useBookmarkPostMutation();
  const user = useAppSelector((state) => state.auth.user);

  useEffect(() => {
    setIsBookmarked(isMarked);
  }, [isMarked]);

  const handleBookmark = async () => {
    if (!postId) return;
    if (!user) {
      toast.error("Please log in to bookmark posts.");
      return;
    }

    const previous = isBookmarked;
    setIsBookmarked(!previous);
    try {
      const res = await bookmarkPost({ postId }).unwrap();
      setIsBookmarked(res.bookmarked);
      toast.success(res.message);
    } catch {
      setIsBookmarked(previous);
      toast.error("Failed to update bookmark");
    }
  };

  return (
    <div>
      <Button
        variant={isBookmarked ? "default" : "outline"}
        size="sm"
        disabled={isLoading}
        onClick={handleBookmark}
        aria-label={isBookmarked ? "Remove bookmark" : "Bookmark post"}
      >
        <Bookmark
          className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`}
        />
      </Button>
    </div>
  );
};

export default BookmarkButton;
