import InsightView from "./InsightView";
import { defineRegistry } from "@json-render/react";
import { catalog } from "../../../shared/catalog.js";
import {
  AnswerView,
  SelfServiceView,
  RelatedQuestionsView,
  ChoiceListView,
} from "../../features/faq/components/FaqWidgets";
import ChartView from "../../features/analytics/components/ChartView";
import DataTableView from "../../features/analytics/components/DataTableView";
import MetricView from "../../features/analytics/components/MetricView";
import InfoListView from "./InfoListView";
export { DataContext } from "./DataContext";
export const { registry } = defineRegistry(catalog, {
  components: {
    Answer: ({ props }) => <AnswerView {...props} />,
    SelfService: ({ props }) => <SelfServiceView {...props} />,
    RelatedQuestions: ({ props }) => <RelatedQuestionsView {...props} />,
    ChoiceList: ({ props }) => <ChoiceListView {...props} />,
    Grid: ({ props, children }) => (
      <div className={"ui-grid columns-" + props.columns}>{children}</div>
    ),
    Section: ({ props, children }) => (
      <section className="ui-section">
        <div className="section-heading">
          <h2>{props.title}</h2>
          <p>{props.description}</p>
        </div>
        {children}
      </section>
    ),
    Metric: ({ props }) => <MetricView {...props} />,
    Chart: ({ props }) => <ChartView {...props} />,
    DataTable: ({ props }) => <DataTableView {...props} />,
    InfoList: ({ props }) => <InfoListView {...props} />,
    Insight: ({ props }) => <InsightView {...props} />,
  },
});
