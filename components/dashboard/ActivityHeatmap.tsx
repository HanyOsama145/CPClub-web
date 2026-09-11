"use client";

import React, { useState, useMemo } from 'react';

interface StudentActivity {
  date: string;
  solved_count: number;
}

interface Props {
  activity: StudentActivity[];
  theme?: "dark" | "light";
}

export default function ActivityHeatmap({ activity, theme = "dark" }: Props) {
  const isDark = theme === "dark";
  // Theme-aware tokens (light branch matches the public website)
  const cardCls = isDark ? "glass-card" : "bg-white border border-onyx/10 shadow-sm";
  const txt = isDark ? "text-smoke" : "text-onyx";
  const txtMuted = isDark ? "text-smoke/40" : "text-onyx/50";
  const txtFaint = isDark ? "text-smoke/30" : "text-onyx/40";
  const emptyCell = isDark ? "bg-white/[0.06]" : "bg-onyx/[0.06]";
  const hoverRing = isDark ? "hover:ring-white/50" : "hover:ring-onyx/30";
  const selectCls = isDark
    ? "bg-white/[0.04] border-white/[0.08] text-smoke"
    : "bg-white border-onyx/15 text-onyx";
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());

  // Determine available years from activity
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    activity.forEach(a => {
      if (a.date) {
        years.add(new Date(a.date).getFullYear().toString());
      }
    });
    const thisYear = new Date().getFullYear().toString();
    years.add(thisYear);
    return ["Last year", ...Array.from(years).sort().reverse()];
  }, [activity]);

  const { weeks, monthLabels, totalInRange } = useMemo(() => {
    let startDate = new Date();
    let endDate = new Date();

    if (selectedYear === "Last year") {
      startDate.setDate(endDate.getDate() - 364);
    } else {
      startDate = new Date(parseInt(selectedYear), 0, 1);
      endDate = new Date(parseInt(selectedYear), 11, 31);
    }

    // Align start to the previous Sunday
    const startOffset = startDate.getDay();
    const calendarStart = new Date(startDate);
    calendarStart.setDate(calendarStart.getDate() - startOffset);

    const generatedWeeks: any[][] = [];
    const generatedMonths: { name: string; weekIndex: number }[] = [];
    let currentMonth = -1;
    let total = 0;

    let curr = new Date(calendarStart);
    let currentWeek: any[] = [];
    let weekIndex = 0;

    while (curr <= endDate || currentWeek.length > 0) {
      if (currentWeek.length === 7) {
        generatedWeeks.push(currentWeek);
        currentWeek = [];
        weekIndex++;
      }

      if (curr > endDate && currentWeek.length === 0) {
        break;
      }

      // Track month labels
      if (curr >= startDate && curr <= endDate) {
        if (curr.getMonth() !== currentMonth) {
          generatedMonths.push({
            name: curr.toLocaleString('default', { month: 'short' }),
            weekIndex: weekIndex
          });
          currentMonth = curr.getMonth();
        }
      }

      const dateStr = curr.toISOString().split('T')[0];
      const act = activity.find(a => a.date === dateStr);
      const isOutOfRange = curr < startDate || curr > endDate;
      const count = act ? act.solved_count : 0;
      if (!isOutOfRange) total += count;

      currentWeek.push({
        date: dateStr,
        count,
        outOfRange: isOutOfRange
      });

      curr.setDate(curr.getDate() + 1);
    }

    // push the last week if incomplete
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push({ date: null, count: 0, outOfRange: true });
      }
      generatedWeeks.push(currentWeek);
    }

    return { weeks: generatedWeeks, monthLabels: generatedMonths, totalInRange: total };
  }, [selectedYear, activity]);

  const getStreakIntensity = (count: number) => {
    if (count === 0) return emptyCell;
    if (count <= 2) return "bg-[#39B54A]/35";
    if (count <= 4) return "bg-[#39B54A]/60";
    if (count <= 6) return "bg-[#39B54A]/80";
    return "bg-[#39B54A]";
  };

  const weekCount = weeks.length || 1;
  const dayLabels = ["Sun", "", "Tue", "", "Thu", "", "Sat"];

  return (
    <div className={`${cardCls} rounded-2xl p-5 sm:p-6 w-full h-full flex flex-col transition-colors duration-300`}>
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-[#39B54A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <h3 className={`text-[14px] font-bold ${txt}`}>Activity</h3>
          <span className={`text-[11px] ${txtFaint}`}>{totalInRange} solved</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] ${txtMuted} font-medium hidden sm:block`}>Year</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className={`${selectCls} border rounded-lg px-2.5 py-1.5 text-[12px] font-bold outline-none focus:border-[#0071BC] transition-colors cursor-pointer`}
          >
            {availableYears.map(y => (
              <option key={y} value={y} className={isDark ? "bg-[#0d1127] text-smoke" : "bg-white text-gray-900"}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Fluid grid — stretches to fill the card width; scrolls only on very narrow screens */}
      <div className="flex-1 overflow-x-auto custom-scrollbar">
        <div className="min-w-[560px]">
          {/* Month labels (offset by the day-label column) */}
          <div className="flex gap-2 mb-1.5">
            <div className="w-[26px] shrink-0" />
            <div className="flex-1 relative h-4">
              {monthLabels.map((m, idx) => (
                <span
                  key={idx}
                  className={`absolute text-[10px] font-bold ${txtMuted}`}
                  style={{ left: `${(m.weekIndex / weekCount) * 100}%` }}
                >
                  {m.name}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-2 items-stretch">
            {/* Day labels — 7 rows that stretch to match the grid height */}
            <div className="w-[26px] shrink-0 grid" style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))", gap: 3 }}>
              {dayLabels.map((d, i) => (
                <div key={i} className={`text-[9px] font-bold ${txtFaint} flex items-center justify-end pr-1 leading-none`}>{d}</div>
              ))}
            </div>

            {/* Week columns */}
            <div className="flex-1 min-w-0 grid" style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))`, gap: 3 }}>
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid" style={{ gridTemplateRows: "repeat(7, minmax(0, 1fr))", gap: 3 }}>
                  {week.map((day, dIdx) => (
                    <div
                      key={dIdx}
                      title={day.outOfRange ? undefined : `${day.count} problem${day.count === 1 ? "" : "s"} on ${day.date}`}
                      className={`w-full aspect-square rounded-[3px] transition-colors ${
                        day.outOfRange ? "bg-transparent" : getStreakIntensity(day.count)
                      } ${!day.outOfRange ? `hover:ring-1 ${hoverRing} cursor-crosshair` : ""}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex justify-end items-center gap-2 mt-4">
        <span className={`text-[10px] ${txtMuted} font-medium`}>Less</span>
        <div className="flex gap-1">
          <div className={`w-[10px] h-[10px] rounded-[2px] ${emptyCell}`} />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]/35" />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]/60" />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]/80" />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]" />
        </div>
        <span className={`text-[10px] ${txtMuted} font-medium`}>More</span>
      </div>
    </div>
  );
}
