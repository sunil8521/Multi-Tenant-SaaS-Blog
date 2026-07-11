import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
type Id = string | number;

type Bookmark = {
    id: Id;
    bookmarked: boolean;
};

interface BookmarkState {
    bookmarks: Bookmark[];
}

const initialState: BookmarkState = {
    bookmarks: [],
};

const bookmarkSlice = createSlice({
    name: "bookmark",
    initialState,
    reducers: {
        toggleBookmark(state, action: PayloadAction<Id>) {
            const postId = action.payload;

            const existing = state.bookmarks.find((b) => b.id === postId);

            if (existing) {
                existing.bookmarked = !existing.bookmarked;

                if (!existing.bookmarked) {
                    state.bookmarks = state.bookmarks.filter((b) => b.id !== postId);
                }
            } else {
                state.bookmarks.push({ id: postId, bookmarked: true });
            }
        },
    },
});

export const { toggleBookmark } = bookmarkSlice.actions;
export default bookmarkSlice;
