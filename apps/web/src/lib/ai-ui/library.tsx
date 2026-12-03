'use client';

import { Bar, BarChart as RechartsBarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from 'recharts';
import { createLibrary, defineComponent, useTriggerAction, type ComponentRenderProps } from '@openuidev/react-lang';
import type { z } from 'zod/v4';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { cn } from '@/lib/utils';
import {
  barChartPropsSchema,
  calloutPropsSchema,
  columnPropsSchema,
  dataTablePropsSchema,
  donutChartPropsSchema,
  metricPropsSchema,
  quickRepliesPropsSchema,
  rowPropsSchema,
} from './schema';

const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
];

const BAR_CHART_CONFIG: ChartConfig = {
  value: { label: 'Amount', color: 'var(--chart-1)' },
};

const ColumnComponent = defineComponent({
  name: 'Column',
  props: columnPropsSchema,
  description:
    'Vertical layout container. Wrap multiple components (e.g. several Metric cards, a chart, a table) in a Column to show them together — every `root` with more than one piece of content must be a Column or Row.',
  component: ({ props, bindSource, renderNode }) => (
    <div {...(bindSource ? bindSource() : {})} className="flex flex-col gap-3">
      {renderNode(props.children)}
    </div>
  ),
});

const RowComponent = defineComponent({
  name: 'Row',
  props: rowPropsSchema,
  description: 'Horizontal layout container, for components that should sit side by side (e.g. 2-3 Metric cards in a row).',
  component: ({ props, bindSource, renderNode }) => (
    <div {...(bindSource ? bindSource() : {})} className="flex flex-row flex-wrap gap-3">
      {renderNode(props.children)}
    </div>
  ),
});

const MetricComponent = defineComponent({
  name: 'Metric',
  props: metricPropsSchema,
  description: 'Single KPI figure with label, formatted INR value, optional delta, and tone (up/down/neutral).',
  component: ({ props, bindSource }) => {
    const toneClass =
      props.tone === 'up'
        ? 'text-success'
        : props.tone === 'down'
          ? 'text-destructive'
          : 'text-muted-foreground';

    return (
      <div
        {...(bindSource ? bindSource() : {})}
        className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5"
      >
        <p className="text-xs font-medium text-muted-foreground">{props.label}</p>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="font-mono tabular-nums text-lg font-semibold text-foreground">
            {props.value}
          </span>
          {props.delta && (
            <Badge variant="outline" className={cn('font-mono tabular-nums text-[11px]', toneClass)}>
              {props.delta}
            </Badge>
          )}
        </div>
      </div>
    );
  },
});

const DataTableComponent = defineComponent({
  name: 'DataTable',
  props: dataTablePropsSchema,
  description: 'Tabular breakdown with string column headers and string rows.',
  component: ({ props, bindSource }) => (
    <div
      {...(bindSource ? bindSource() : {})}
      className="overflow-x-auto rounded-xl border border-border/70 bg-card"
    >
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border/60 bg-muted/40 text-muted-foreground">
          <tr>
            {props.columns.map((col, idx) => (
              <th key={idx} className="px-3 py-2 font-medium">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {props.rows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => {
                const looksNumeric = /^[+-]?[₹\d,.\s%]+$/.test(cell.trim());
                return (
                  <td
                    key={cIdx}
                    className={cn(
                      'px-3 py-2 text-foreground',
                      looksNumeric && 'font-mono tabular-nums'
                    )}
                  >
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),
});

const BarChartComponent = defineComponent({
  name: 'BarChart',
  props: barChartPropsSchema,
  description: 'Vertical bar chart for comparing categories, months, or holdings.',
  component: ({ props, bindSource }) => (
    <div
      {...(bindSource ? bindSource() : {})}
      className="rounded-xl border border-border/70 bg-card p-3"
    >
      <p className="mb-2 text-xs font-semibold text-foreground">{props.title}</p>
      <ChartContainer
        config={BAR_CHART_CONFIG}
        height={180}
        chart={
          <RechartsBarChart data={props.data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
          </RechartsBarChart>
        }
      />
    </div>
  ),
});

const DonutChartComponent = defineComponent({
  name: 'DonutChart',
  props: donutChartPropsSchema,
  description: 'Donut chart showing proportional breakdown across categories or asset classes.',
  component: ({ props, bindSource }) => {
    const config: ChartConfig = Object.fromEntries(
      props.data.map((d, idx) => [
        d.label,
        { label: d.label, color: CHART_COLORS[idx % CHART_COLORS.length]! },
      ])
    );

    return (
      <div
        {...(bindSource ? bindSource() : {})}
        className="rounded-xl border border-border/70 bg-card p-3"
      >
        <p className="mb-2 text-xs font-semibold text-foreground">{props.title}</p>
        <ChartContainer
          config={config}
          height={180}
          chart={
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent />} />
              <Pie
                data={props.data}
                dataKey="value"
                nameKey="label"
                innerRadius={42}
                outerRadius={68}
                paddingAngle={2}
              >
                {props.data.map((entry, idx) => (
                  <Cell key={entry.label} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          }
        />
      </div>
    );
  },
});

const CalloutComponent = defineComponent({
  name: 'Callout',
  props: calloutPropsSchema,
  description: 'Highlighted notice or warning box with tone (info/warning/danger) and text.',
  component: ({ props, bindSource }) => {
    const toneClass =
      props.tone === 'danger'
        ? 'border-destructive/30 bg-destructive/10 text-destructive'
        : props.tone === 'warning'
          ? 'border-warning/30 bg-warning-subtle text-warning-foreground'
          : 'border-primary/30 bg-primary/5 text-foreground';

    return (
      <div
        {...(bindSource ? bindSource() : {})}
        className={cn('rounded-xl border px-3 py-2 text-xs leading-relaxed', toneClass)}
      >
        {props.text}
      </div>
    );
  },
});

function QuickRepliesView({
  props,
  bindSource,
}: ComponentRenderProps<z.infer<typeof quickRepliesPropsSchema>>) {
  const triggerAction = useTriggerAction();
  return (
    <div {...(bindSource ? bindSource() : {})} className="flex flex-wrap gap-1.5 pt-1">
      {props.options.map((option) => (
        <Button
          key={option}
          type="button"
          variant="outline"
          size="sm"
          className="h-7 rounded-full px-2.5 text-xs"
          onClick={() =>
            triggerAction(option, undefined, { type: 'quick_reply', params: { option } })
          }
        >
          {option}
        </Button>
      ))}
    </div>
  );
}

const QuickRepliesComponent = defineComponent({
  name: 'QuickReplies',
  props: quickRepliesPropsSchema,
  description: '2-4 follow-up prompt pills the user can click to ask the next question.',
  component: QuickRepliesView,
});

export const kashmapAiLibrary = createLibrary({
  components: [
    ColumnComponent,
    RowComponent,
    MetricComponent,
    DataTableComponent,
    BarChartComponent,
    DonutChartComponent,
    CalloutComponent,
    QuickRepliesComponent,
  ],
});
