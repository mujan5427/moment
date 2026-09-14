// Pure aggregation used by GET /api/invite/:token/intersection.
//
// Splitting it out lets the route handler stay focused on I/O and lets us
// exercise the logic without a database.

export type ParticipantSubmission = {
  displayName: string;
  // `YYYY-MM-DD` strings that this participant marked as available.
  dates: string[];
};

export type IntersectionDate = {
  date: string;
  count: number;
  total: number;
  isUnanimous: boolean;
  voters: string[];
  nonVoters: string[];
};

export function computeIntersection(
  allDates: string[],
  submissions: ParticipantSubmission[],
): IntersectionDate[] {
  const total = submissions.length;
  const submissionSets = submissions.map((s) => ({
    displayName: s.displayName,
    dates: new Set(s.dates),
  }));

  return allDates.map((date) => {
    const voters: string[] = [];
    const nonVoters: string[] = [];

    for (const s of submissionSets) {
      if (s.dates.has(date)) voters.push(s.displayName);
      else nonVoters.push(s.displayName);
    }

    const count = voters.length;
    return {
      date,
      count,
      total,
      isUnanimous: total > 0 && count === total,
      voters,
      nonVoters,
    };
  });
}
