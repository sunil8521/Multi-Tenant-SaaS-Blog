import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Bookmark } from "lucide-react";
import { useBookmarkPostMutation } from "@/state/api/postApi";
import { useAppDispatch, useAppSelector } from "@/state/hook";
import { toggleBookmark } from "@/state/slices/bookmarkSlice";
const BookmarkButton = ({
  postId,

}: {
  postId: string | undefined;
}) => {
  const [bookmarkPost] = useBookmarkPostMutation();
  const dispatch = useAppDispatch();
  const bookmarks = useAppSelector((state) => state.bookmark.bookmarks);
  const isPostBookmarked = bookmarks.some((b) => b.id === postId);

  const handleBookmark = (postID: string) => {
    bookmarkPost({ postId: postID });
  };

  return (
    <div>
      <Button
        variant={isPostBookmarked ? "default" : "outline"}
        size="sm"
        onClick={() => {
          if (!postId) {
            return;
          }
          dispatch(toggleBookmark(postId));
          handleBookmark(postId);
        }}
      >
        <Bookmark
          className={`h-4 w-4 ${isPostBookmarked ? "fill-current" : ""}`}
        />
      </Button>
    </div>
  );
};

export default BookmarkButton;
