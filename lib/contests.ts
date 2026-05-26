export interface ExternalContest {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM AM/PM
  type: "codeforces" | "atcoder";
  link?: string;
}

export async function getExternalContests(): Promise<ExternalContest[]> {
  try {
    const fetchWithTimeout = async (url: string, ms = 3000) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), ms);
      try {
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(id);
        return await response.json();
      } catch (err) {
        clearTimeout(id);
        throw err;
      }
    };

    const [cfRes, acRes] = await Promise.allSettled([
      fetchWithTimeout("https://codeforces.com/api/contest.list", 5000),
      fetchWithTimeout("https://kontests.net/api/v1/at_coder", 3000)
    ]);

    const contests: ExternalContest[] = [];

    // Parse Codeforces
    if (cfRes.status === "fulfilled" && cfRes.value?.status === "OK") {
      const cfData = cfRes.value.result || [];
      const upcoming = cfData.filter((c: any) => c.phase === "BEFORE");
      upcoming.forEach((c: any) => {
        const d = new Date(c.startTimeSeconds * 1000);
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        contests.push({
          id: `cf-${c.id}`,
          title: c.name,
          date: dateStr,
          time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          type: "codeforces",
          link: `https://codeforces.com/contests/${c.id}`
        });
      });
    }

    // Parse AtCoder
    if (acRes.status === "fulfilled" && Array.isArray(acRes.value)) {
      acRes.value.forEach((c: any) => {
        const d = new Date(c.start_time);
        // Only include future contests and ONLY AtCoder Beginner Contest
        if (d.getTime() > Date.now() && c.name.startsWith("AtCoder Beginner Contest")) {
          const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          contests.push({
            id: `ac-${c.name}`,
            title: c.name,
            date: dateStr,
            time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            type: "atcoder",
            link: c.url
          });
        }
      });
    }

    return contests;
  } catch (error) {
    console.error("Failed to fetch external contests:", error);
    return [];
  }
}
