'use client';

import * as React from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDisplayDate } from '@repo/shared/utils';

export interface DateRange {
  startDate?: string;
  endDate?: string;
}

export interface DateRangePickerProps {
  startDate?: string;
  endDate?: string;
  onDateRangeChange: (range: DateRange) => void;
  className?: string;
}

interface Preset {
  id: string;
  label: string;
  getRange: () => DateRange;
}

const PRESETS: Preset[] = [
  {
    id: 'today',
    label: 'Today',
    getRange: () => {
      const today = new Date();
      const s = format(today, 'yyyy-MM-dd');
      return { startDate: s, endDate: s };
    },
  },
  {
    id: 'yesterday',
    label: 'Yesterday',
    getRange: () => {
      const y = subDays(new Date(), 1);
      const s = format(y, 'yyyy-MM-dd');
      return { startDate: s, endDate: s };
    },
  },
  {
    id: 'this_week',
    label: 'This week',
    getRange: () => {
      const now = new Date();
      return {
        startDate: format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        endDate: format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
      };
    },
  },
  {
    id: 'last_week',
    label: 'Last week',
    getRange: () => {
      const prevWeek = subWeeks(new Date(), 1);
      return {
        startDate: format(startOfWeek(prevWeek, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        endDate: format(endOfWeek(prevWeek, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
      };
    },
  },
  {
    id: 'this_month',
    label: 'This month',
    getRange: () => {
      const now = new Date();
      return {
        startDate: format(startOfMonth(now), 'yyyy-MM-dd'),
        endDate: format(endOfMonth(now), 'yyyy-MM-dd'),
      };
    },
  },
  {
    id: 'last_month',
    label: 'Last month',
    getRange: () => {
      const prev = subMonths(new Date(), 1);
      return {
        startDate: format(startOfMonth(prev), 'yyyy-MM-dd'),
        endDate: format(endOfMonth(prev), 'yyyy-MM-dd'),
      };
    },
  },
  {
    id: 'this_year',
    label: 'This year',
    getRange: () => {
      const now = new Date();
      return {
        startDate: format(startOfYear(now), 'yyyy-MM-dd'),
        endDate: format(endOfYear(now), 'yyyy-MM-dd'),
      };
    },
  },
  {
    id: 'last_year',
    label: 'Last year',
    getRange: () => {
      const prevYear = subYears(new Date(), 1);
      return {
        startDate: format(startOfYear(prevYear), 'yyyy-MM-dd'),
        endDate: format(endOfYear(prevYear), 'yyyy-MM-dd'),
      };
    },
  },
  {
    id: 'all_time',
    label: 'All time',
    getRange: () => ({ startDate: undefined, endDate: undefined }),
  },
];

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function DateRangePicker({
  startDate,
  endDate,
  onDateRangeChange,
  className,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [tempStart, setTempStart] = React.useState<string | undefined>(startDate);
  const [tempEnd, setTempEnd] = React.useState<string | undefined>(endDate);
  const [hoverDate, setHoverDate] = React.useState<string | null>(null);
  const [activePreset, setActivePreset] = React.useState<string | null>(null);

  // Sync temp state with prop changes when opening
  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setTempStart(startDate);
      setTempEnd(endDate);
      setHoverDate(null);
    }
    setIsOpen(nextOpen);
  }

  const [viewMonth, setViewMonth] = React.useState<Date>(() => {
    if (startDate) {
      try {
        return parseISO(startDate);
      } catch {
        return new Date();
      }
    }
    return new Date();
  });

  const nextMonth = React.useMemo(() => addMonths(viewMonth, 1), [viewMonth]);

  function handleSelectPreset(preset: Preset) {
    const range = preset.getRange();
    setTempStart(range.startDate);
    setTempEnd(range.endDate);
    setActivePreset(preset.id);
    if (range.startDate) {
      try {
        setViewMonth(parseISO(range.startDate));
      } catch {
        // keep current
      }
    }
  }

  function handleDayClick(dayStr: string) {
    setActivePreset(null);
    if (!tempStart || (tempStart && tempEnd)) {
      setTempStart(dayStr);
      setTempEnd(undefined);
    } else {
      if (dayStr < tempStart) {
        setTempEnd(tempStart);
        setTempStart(dayStr);
      } else {
        setTempEnd(dayStr);
      }
    }
  }

  function handleApply() {
    onDateRangeChange({ startDate: tempStart, endDate: tempEnd });
    setIsOpen(false);
  }

  function handleCancel() {
    setTempStart(startDate);
    setTempEnd(endDate);
    setIsOpen(false);
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onDateRangeChange({ startDate: undefined, endDate: undefined });
    setTempStart(undefined);
    setTempEnd(undefined);
    setActivePreset('all_time');
  }

  // Display label on the trigger button
  const triggerLabel = React.useMemo(() => {
    if (startDate && endDate) {
      if (startDate === endDate) return formatDisplayDate(startDate);
      return `${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}`;
    }
    if (startDate) return `From ${formatDisplayDate(startDate)}`;
    if (endDate) return `Until ${formatDisplayDate(endDate)}`;
    return 'Date Range';
  }, [startDate, endDate]);

  const hasActiveRange = Boolean(startDate || endDate);

  function renderMonthDays(monthDate: Date) {
    const start = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    // Effective end for hover preview
    const effectiveEnd = tempEnd ?? (tempStart && hoverDate && hoverDate >= tempStart ? hoverDate : undefined);
    const effectiveStart = tempStart && hoverDate && !tempEnd && hoverDate < tempStart ? hoverDate : tempStart;

    return (
      <div className="space-y-2">
        <div className="text-foreground text-center text-xs font-semibold">
          {format(monthDate, 'MMMM yyyy')}
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {WEEKDAYS.map((w) => (
            <span key={w} className="text-muted-foreground text-[11px] font-medium py-1">
              {w}
            </span>
          ))}
          {days.map((day) => {
            const dayStr = format(day, 'yyyy-MM-dd');
            const inMonth = isSameMonth(day, monthDate);
            const isStart = effectiveStart === dayStr;
            const isEnd = effectiveEnd === dayStr;
            const isInRange =
              effectiveStart && effectiveEnd && dayStr >= effectiveStart && dayStr <= effectiveEnd;

            return (
              <div
                key={dayStr}
                className={cn(
                  'relative h-8 flex items-center justify-center p-0',
                  isInRange && 'bg-primary/15',
                  isStart && isInRange && 'rounded-l-lg',
                  isEnd && isInRange && 'rounded-r-lg',
                  isStart && isEnd && 'rounded-lg'
                )}
              >
                <button
                  type="button"
                  onClick={() => handleDayClick(dayStr)}
                  onMouseEnter={() => setHoverDate(dayStr)}
                  onMouseLeave={() => setHoverDate(null)}
                  className={cn(
                    'size-7 flex items-center justify-center text-xs font-medium rounded-lg transition-colors',
                    !inMonth && 'text-muted-foreground/35',
                    inMonth && !isStart && !isEnd && 'text-foreground hover:bg-accent/80',
                    (isStart || isEnd) &&
                      'bg-primary text-primary-foreground font-semibold shadow-sm hover:bg-primary/90'
                  )}
                >
                  {format(day, 'd')}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        className={cn(
          'flex h-10 sm:h-9 min-h-[44px] sm:min-h-0 items-center gap-2 rounded-xl border border-input bg-card/60 px-3 text-xs font-medium transition-colors hover:bg-accent/50 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50',
          hasActiveRange && 'border-primary/40 bg-primary/5 text-foreground',
          className
        )}
      >
        <CalendarIcon className="text-muted-foreground size-3.5 shrink-0" />
        <span className="truncate">{triggerLabel}</span>
        {hasActiveRange && (
          <span
            role="button"
            tabIndex={0}
            onClick={handleClear}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClear(e as unknown as React.MouseEvent);
              }
            }}
            className="hover:bg-muted text-muted-foreground hover:text-foreground ml-1 rounded-full p-0.5 transition-colors"
            title="Clear date range"
          >
            <X className="size-3" />
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="z-50 w-auto rounded-2xl border border-border/80 bg-card p-0 shadow-2xl overflow-hidden max-w-[95vw] sm:max-w-none"
      >
        <div className="flex flex-col sm:flex-row">
          {/* Preset Sidebar (Desktop) */}
          <div className="hidden sm:flex sm:flex-col w-36 border-r border-border/60 p-2.5 space-y-0.5 bg-muted/20">
            {PRESETS.map((p) => {
              const isSelected = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p)}
                  className={cn(
                    'w-full text-left px-2.5 py-1.5 text-xs rounded-lg transition-colors font-medium',
                    isSelected
                      ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Preset Bar (Mobile pills) */}
          <div className="sm:hidden flex items-center gap-1.5 overflow-x-auto p-2 border-b border-border/60 bg-muted/20">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={cn(
                  'whitespace-nowrap px-2.5 py-1 text-xs rounded-lg transition-colors font-medium shrink-0',
                  activePreset === p.id
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'bg-accent/50 text-muted-foreground'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Calendar Area */}
          <div className="p-4 space-y-4">
            {/* Month Navigation Bar */}
            <div className="flex items-center justify-between px-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setViewMonth((m) => subMonths(m, 1))}
                aria-label="Previous month"
                className="size-7"
              >
                <ChevronLeft className="size-4" />
              </Button>

              <div className="text-muted-foreground text-xs font-medium sm:hidden">
                {format(viewMonth, 'MMMM yyyy')}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setViewMonth((m) => addMonths(m, 1))}
                aria-label="Next month"
                className="size-7"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            {/* Months: 2-month grid on desktop, 1-month on mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {renderMonthDays(viewMonth)}
              <div className="hidden sm:block">{renderMonthDays(nextMonth)}</div>
            </div>
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="border-t border-border/60 bg-muted/15 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground w-full sm:w-auto">
            <span className="font-medium text-foreground">
              {tempStart ? formatDisplayDate(tempStart) : 'Start'}
            </span>
            <span>–</span>
            <span className="font-medium text-foreground">
              {tempEnd ? formatDisplayDate(tempEnd) : 'End'}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="h-8 text-xs px-3"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleApply}
              className="h-8 text-xs px-4 rounded-xl font-medium"
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
