import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from "react";
import { SavedContentStorage, SavedContent } from "@/utils/savedContentStorage";
import { isBlogPostDetailUrl, getContentTypeFromUrl, extractSlugFromUrl } from "@/utils/blogUrl";

interface SavedContentContextType {
  currentUrl: string;
  isCurrentPageSaveable: boolean;
  isCurrentPageSaved: boolean;
  currentPageType: SavedContent["type"] | null;
  currentPageSlug: string | null;
  savedCounts: { posts: number };
  setCurrentUrl: (url: string) => void;
  saveCurrentPage: (
    pageData?: Partial<Omit<SavedContent, "id" | "type" | "slug" | "savedAt">>
  ) => Promise<boolean>;
  removeSavedContent: (type: SavedContent["type"], id: string) => Promise<boolean>;
  refreshSavedCounts: () => Promise<void>;
  checkIfCurrentPageSaved: () => Promise<void>;
  forceRefreshSavedState: () => Promise<void>;
}

const SavedContentContext = createContext<SavedContentContextType | undefined>(
  undefined
);

export function SavedContentProvider({ children }: { children: ReactNode }) {
  const [currentUrl, setCurrentUrlState] = useState<string>("");
  const [isCurrentPageSaved, setIsCurrentPageSaved] = useState(false);
  const [savedCounts, setSavedCounts] = useState({ posts: 0 });

  const isCurrentPageSaveable = currentUrl
    ? isBlogPostDetailUrl(currentUrl)
    : false;
  const currentPageType = currentUrl ? getContentTypeFromUrl(currentUrl) : null;
  const currentPageSlug = currentUrl ? extractSlugFromUrl(currentUrl) : null;

  const setCurrentUrl = useCallback(async (url: string) => {
    if (!url || typeof url !== "string" || url.trim() === "") {
      setCurrentUrlState("");
      setIsCurrentPageSaved(false);
      return;
    }

    setCurrentUrlState(url);

    if (isBlogPostDetailUrl(url)) {
      const isSaved = await SavedContentStorage.isContentSavedByUrl(url);
      setIsCurrentPageSaved(isSaved);
    } else {
      setIsCurrentPageSaved(false);
    }
  }, []);

  const checkIfCurrentPageSaved = useCallback(async () => {
    if (isCurrentPageSaveable && currentUrl) {
      const isSaved = await SavedContentStorage.isContentSavedByUrl(currentUrl);
      setIsCurrentPageSaved(isSaved);
    } else {
      setIsCurrentPageSaved(false);
    }
  }, [isCurrentPageSaveable, currentUrl]);

  const forceRefreshSavedState = useCallback(async () => {
    await checkIfCurrentPageSaved();
  }, [checkIfCurrentPageSaved]);

  const refreshSavedCounts = useCallback(async () => {
    try {
      const counts = await SavedContentStorage.getAllSavedContentCounts();
      setSavedCounts(counts);
    } catch {}
  }, []);

  const saveCurrentPage = useCallback(
    async (
      pageData?: Partial<Omit<SavedContent, "id" | "type" | "slug" | "savedAt">>
    ): Promise<boolean> => {
      try {
        if (!currentPageType || !currentPageSlug || !currentUrl) {
          return false;
        }

        if (pageData?.url && pageData.url !== currentUrl) {
          return false;
        }

        const alreadySaved = await SavedContentStorage.isContentSavedByUrl(
          currentUrl
        );
        if (alreadySaved) {
        }

        const finalData = {
          title: "Saved Content",
          description: "This page has been saved for offline viewing",
          image: "",
          url: currentUrl,
          content: "<p>Content will be extracted from webview</p>",
          ...pageData,
        };

        const savedContent: SavedContent = {
          id: currentPageSlug,
          type: "posts",
          slug: currentPageSlug,
          savedAt: new Date().toISOString(),
          ...finalData,
        };

        await SavedContentStorage.saveContent(savedContent);
        setIsCurrentPageSaved(true);
        await refreshSavedCounts();

        return true;
      } catch {
        return false;
      }
    },
    [currentPageType, currentPageSlug, currentUrl, refreshSavedCounts]
  );

  const removeSavedContent = useCallback(
    async (type: SavedContent["type"], id: string): Promise<boolean> => {
      try {
        await SavedContentStorage.removeSavedContent(type, id);

        if (type === currentPageType && id === currentPageSlug && currentUrl) {
          setIsCurrentPageSaved(false);
        }

        await refreshSavedCounts();
        return true;
      } catch {
        return false;
      }
    },
    [currentPageType, currentPageSlug, currentUrl, refreshSavedCounts]
  );

  useEffect(() => {
    refreshSavedCounts();
  }, [refreshSavedCounts]);

  useEffect(() => {
    checkIfCurrentPageSaved();
  }, [checkIfCurrentPageSaved]);

  const value: SavedContentContextType = {
    currentUrl,
    isCurrentPageSaveable,
    isCurrentPageSaved,
    currentPageType,
    currentPageSlug,
    savedCounts,
    setCurrentUrl,
    saveCurrentPage,
    removeSavedContent,
    refreshSavedCounts,
    checkIfCurrentPageSaved,
    forceRefreshSavedState,
  };

  return (
    <SavedContentContext.Provider value={value}>
      {children}
    </SavedContentContext.Provider>
  );
}

export function useSavedContent() {
  const context = useContext(SavedContentContext);
  if (context === undefined) {
    throw new Error(
      "useSavedContent must be used within a SavedContentProvider"
    );
  }
  return context;
}
