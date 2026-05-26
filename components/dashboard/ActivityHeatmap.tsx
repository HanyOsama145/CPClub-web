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

  const { weeks, monthLabels } = useMemo(() => {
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
          // If the month just changed, add a label for this week column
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

      currentWeek.push({
        date: dateStr,
        count: act ? act.solved_count : 0,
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

    return { weeks: generatedWeeks, monthLabels: generatedMonths };
  }, [selectedYear, activity]);

  const getStreakIntensity = (count: number) => {
    if (count === 0) return isDark ? "bg-white/5" : "bg-gray-100";
    if (count <= 2) return "bg-[#39B54A]/30";
    if (count <= 4) return "bg-[#39B54A]/60";
    if (count <= 6) return "bg-[#39B54A]/80";
    return "bg-[#39B54A]";
  };

  return (
    <div className={`glass-card rounded-2xl p-5 sm:p-6 w-full overflow-hidden flex flex-col transition-colors duration-300`}>
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-[#39B54A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <h3 className={`text-[16px] font-bold text-smoke`}>Activity Heatmap</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[12px] text-smoke/50 font-medium hidden sm:block`}>Choose year:</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className={`bg-dark-bg/50 border-white/10 text-smoke border rounded-lg px-3 py-1.5 text-[12px] font-bold outline-none focus:border-[#0071BC] transition-colors cursor-pointer`}
          >
            {availableYears.map(y => (
              <option key={y} value={y} className={isDark ? "bg-dark-bg text-smoke" : "bg-white text-gray-900"}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Heatmap Grid Wrapper */}
      <div className="overflow-x-auto pb-4 custom-scrollbar">
        <div className="min-w-max">
          {/* Months Header */}
          <div className="flex mb-2" style={{ paddingLeft: '30px' }}>
            <div className="relative w-full h-4">
              {monthLabels.map((m, idx) => (
                <span 
                  key={idx} 
                  className="absolute text-[10px] font-bold text-smoke/40"
                  style={{ left: `${m.weekIndex * 15}px` }} // 12px width + 3px gap = 15px per week column
                >
                  {m.name}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-[3px]">
            {/* Days Y-Axis */}
            <div className="flex flex-col gap-[3px] w-[26px] mt-[1px]">
              <div className="h-[12px] text-[9px] font-bold text-smoke/30 flex items-center justify-end pr-1">Sun</div>
              <div className="h-[12px]"></div>
              <div className="h-[12px] text-[9px] font-bold text-smoke/30 flex items-center justify-end pr-1">Tue</div>
              <div className="h-[12px]"></div>
              <div className="h-[12px] text-[9px] font-bold text-smoke/30 flex items-center justify-end pr-1">Thu</div>
              <div className="h-[12px]"></div>
              <div className="h-[12px] text-[9px] font-bold text-smoke/30 flex items-center justify-end pr-1">Sat</div>
            </div>

            {/* Grid Columns (Weeks) */}
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((day, dIdx) => (
                  <div 
                    key={dIdx} 
                    title={day.outOfRange ? undefined : `${day.count} problems on ${day.date}`}
                    className={`w-[12px] h-[12px] rounded-[2px] transition-colors ${
                      day.outOfRange ? "bg-transparent" : getStreakIntensity(day.count)
                    } ${!day.outOfRange && 'hover:ring-1 hover:ring-white/50 cursor-crosshair'}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Legend */}
      <div className="flex justify-end items-center gap-2 mt-2">
        <span className="text-[10px] text-smoke/40 font-medium">Less</span>
        <div className="flex gap-1">
          <div className={`w-[10px] h-[10px] rounded-[2px] bg-white/5`} />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]/30" />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]/60" />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]/80" />
          <div className="w-[10px] h-[10px] rounded-[2px] bg-[#39B54A]" />
        </div>
        <span className="text-[10px] text-smoke/40 font-medium">More</span>
      </div>
    </div>
  );
}
