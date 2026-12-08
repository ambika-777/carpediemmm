import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_PAGE_STYLE,
  notebookPreferenceQueryOptions,
} from "@/lib/notebook-preferences";

export function PageStyleManager() {
  const { data } = useQuery(notebookPreferenceQueryOptions);
  const pageStyle = data?.page_style ?? DEFAULT_PAGE_STYLE;

  useEffect(() => {
    document.documentElement.dataset["pageStyle"] = pageStyle;
  }, [pageStyle]);

  return null;
}
