import { z } from 'zod/v4';
import { createLibrary, defineComponent } from '@openuidev/lang-core';

export const metricPropsSchema = z.object({
  label: z.string(),
  value: z.string(),
  delta: z.string().optional(),
  tone: z.enum(['up', 'down', 'neutral']).optional(),
});

export const dataTablePropsSchema = z.object({
  columns: z.array(z.string()),
  rows: z.array(z.array(z.string())),
});

export const chartPointSchema = z.object({
  label: z.string(),
  value: z.number(),
});

export const barChartPropsSchema = z.object({
  title: z.string(),
  data: z.array(chartPointSchema),
});

export const donutChartPropsSchema = z.object({
  title: z.string(),
  data: z.array(chartPointSchema),
});

export const calloutPropsSchema = z.object({
  tone: z.enum(['info', 'warning', 'danger']),
  text: z.string(),
});

export const quickRepliesPropsSchema = z.object({
  options: z.array(z.string()),
});

/** `children` holds references to other statements (e.g. `Column([metricA, metricB])`), so the
 * parser's own component-prop validation — not this schema — checks each child resolves to a
 * defined component; `z.any()` here only shapes the array itself. */
export const columnPropsSchema = z.object({
  children: z.array(z.any()),
});

export const rowPropsSchema = z.object({
  children: z.array(z.any()),
});

const noopComponent = () => null;

const promptLibrary = createLibrary({
  components: [
    defineComponent({
      name: 'Column',
      props: columnPropsSchema,
      description:
        'Vertical layout container. Wrap multiple components (e.g. several Metric cards, a chart, a table) in a Column to show them together — every `root` with more than one piece of content must be a Column or Row.',
      component: noopComponent,
    }),
    defineComponent({
      name: 'Row',
      props: rowPropsSchema,
      description: 'Horizontal layout container, for components that should sit side by side (e.g. 2-3 Metric cards in a row).',
      component: noopComponent,
    }),
    defineComponent({
      name: 'Metric',
      props: metricPropsSchema,
      description: 'Single KPI figure with label, formatted INR value, optional delta, and tone (up/down/neutral).',
      component: noopComponent,
    }),
    defineComponent({
      name: 'DataTable',
      props: dataTablePropsSchema,
      description: 'Tabular breakdown with string column headers and string rows.',
      component: noopComponent,
    }),
    defineComponent({
      name: 'BarChart',
      props: barChartPropsSchema,
      description: 'Vertical bar chart for comparing categories, months, or holdings.',
      component: noopComponent,
    }),
    defineComponent({
      name: 'DonutChart',
      props: donutChartPropsSchema,
      description: 'Donut chart showing proportional breakdown across categories or asset classes.',
      component: noopComponent,
    }),
    defineComponent({
      name: 'Callout',
      props: calloutPropsSchema,
      description: 'Highlighted notice or warning box with tone (info/warning/danger) and text.',
      component: noopComponent,
    }),
    defineComponent({
      name: 'QuickReplies',
      props: quickRepliesPropsSchema,
      description: '2-4 follow-up prompt pills the user can click to ask the next question.',
      component: noopComponent,
    }),
  ],
});

let cachedPrompt: string | null = null;

/**
 * Generates the OpenUI Lang system prompt for our 6-component library (server-safe, no DOM).
 * Instructs the model to use plain Markdown for simple conversational replies ("hi") and
 * OpenUI Lang only when presenting structured metrics, tables, or charts.
 */
export function getOpenUiSystemPrompt(): string {
  if (!cachedPrompt) {
    const generated = promptLibrary.prompt();
    cachedPrompt = `${generated}

Formatting guidance:
- For simple greetings or short 1-2 sentence conversational replies (e.g. "hi", "thanks"), respond in plain Markdown — do NOT emit OpenUI Lang.
- For spending breakdowns, portfolio summaries, comparisons, or multi-row financial answers, respond using the OpenUI Lang components above.
- Only Column, Row, Metric, DataTable, BarChart, DonutChart, Callout, and QuickReplies exist — never invent a component name (e.g. "Root", "Stack", "Card", "Div"). A single component may be the root directly (e.g. \`root = Metric(...)\`); use Column or Row only when combining more than one.`;
  }
  return cachedPrompt;
}
