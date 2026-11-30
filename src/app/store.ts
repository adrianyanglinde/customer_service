import { configureStore, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
export type Scene = "analytics" | "faq";
export type Filters = {
  days: number;
  channel: string;
  project: string;
  department?: string;
  game?: string;
  agent?: string;
  report?: string;
  groupBy?: string;
};
const workspace = createSlice({
  name: "workspace",
  initialState: {
    scene: "analytics" as Scene,
    mode: "demo" as "demo" | "llm",
    filters: { days: 30, channel: "全部渠道", project: "全部项目" } as Filters,
  },
  reducers: {
    setScene: (s, a: PayloadAction<Scene>) => {
      s.scene = a.payload;
    },
    setMode: (s, a: PayloadAction<"demo" | "llm">) => {
      s.mode = a.payload;
    },
    setFilters: (s, a: PayloadAction<Filters>) => {
      s.filters = a.payload;
    },
  },
});
export const { setScene, setMode, setFilters } = workspace.actions;
export const store = configureStore({
  reducer: { workspace: workspace.reducer },
});
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useWorkspace = () =>
  useSelector((s: ReturnType<typeof store.getState>) => s.workspace);
