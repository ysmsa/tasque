//! Pure recurrence date/time calculation for recurring tasks.
//!
//! Supports minute, hour, daily, weekly (with specific ISO weekdays 1=Mon..7=Sun),
//! monthly (clamped to month length), and yearly rules, plus optional `end_date`.

use chrono::{Datelike, Duration, Months, NaiveDate, NaiveDateTime};

use crate::task::{RecurrenceFrequency, RecurrenceRule};

/// Parses either `YYYY-MM-DD` or an RFC-3339 / ISO-8601 timestamp into `NaiveDate`.
pub fn parse_date(raw: &str) -> Option<NaiveDate> {
    let trimmed = raw.trim();
    if trimmed.len() >= 10 {
        if let Ok(d) = NaiveDate::parse_from_str(&trimmed[..10], "%Y-%m-%d") {
            return Some(d);
        }
    }
    None
}

/// Normalizes weekday numbers so both `0` (JS Sunday) and `7` (ISO Sunday) map to 7,
/// while `1..=6` map to Monday..Saturday.
fn normalize_weekday(day: u32) -> Option<u32> {
    match day {
        0 | 7 => Some(7),
        1..=6 => Some(day),
        _ => None,
    }
}

/// Computes the next due date (`YYYY-MM-DD`) after `from_date` for `rule`.
///
/// Returns `None` if `end_date` would be exceeded.
pub fn next_due_date(rule: &RecurrenceRule, from_date: NaiveDate) -> Option<String> {
    let step = rule.interval.max(1) as u32;

    let candidate = match rule.frequency {
        RecurrenceFrequency::Minute | RecurrenceFrequency::Hour => {
            // Sub-day rules keep the task on the same or next day when completed.
            from_date
        }
        RecurrenceFrequency::Daily => from_date + Duration::days(step as i64),
        RecurrenceFrequency::Weekly => {
            let mut days: Vec<u32> = rule
                .days_of_week
                .iter()
                .filter_map(|d| normalize_weekday(*d))
                .collect();
            days.sort_unstable();
            days.dedup();

            if days.is_empty() {
                from_date + Duration::weeks(step as i64)
            } else {
                let current_wd = from_date.weekday().number_from_monday();
                if let Some(&next_wd) = days.iter().find(|&&d| d > current_wd) {
                    from_date + Duration::days((next_wd - current_wd) as i64)
                } else {
                    let first_wd = days[0];
                    let days_to_next_monday = (8 - current_wd) as i64;
                    let extra_weeks = (step.saturating_sub(1)) as i64 * 7;
                    from_date
                        + Duration::days(days_to_next_monday + extra_weeks + (first_wd - 1) as i64)
                }
            }
        }
        RecurrenceFrequency::Monthly => from_date.checked_add_months(Months::new(step))?,
        RecurrenceFrequency::Yearly => from_date.checked_add_months(Months::new(step * 12))?,
    };

    if let Some(ref end_raw) = rule.end_date {
        if let Some(end_date) = parse_date(end_raw) {
            if candidate > end_date {
                return None;
            }
        }
    }

    Some(candidate.format("%Y-%m-%d").to_string())
}

/// Computes the next trigger timestamp (RFC3339-like `YYYY-MM-DDTHH:MM:SS`)
/// for interval-based rules.
#[allow(dead_code)]
pub fn next_interval_datetime(
    frequency: RecurrenceFrequency,
    interval: i32,
    from: NaiveDateTime,
) -> NaiveDateTime {
    let step = interval.max(1) as i64;
    match frequency {
        RecurrenceFrequency::Minute => from + Duration::minutes(step),
        RecurrenceFrequency::Hour => from + Duration::hours(step),
        RecurrenceFrequency::Daily => from + Duration::days(step),
        RecurrenceFrequency::Weekly => from + Duration::weeks(step),
        RecurrenceFrequency::Monthly => {
            from.date()
                .checked_add_months(Months::new(step as u32))
                .map(|d| d.and_time(from.time()))
                .unwrap_or(from + Duration::days(30 * step))
        }
        RecurrenceFrequency::Yearly => {
            from.date()
                .checked_add_months(Months::new((step * 12) as u32))
                .map(|d| d.and_time(from.time()))
                .unwrap_or(from + Duration::days(365 * step))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_rule(freq: RecurrenceFrequency, interval: i32) -> RecurrenceRule {
        RecurrenceRule {
            id: "r1".into(),
            task_id: "t1".into(),
            frequency: freq,
            interval,
            days_of_week: vec![],
            end_date: None,
            repeat_until_done: false,
            created_at: String::new(),
        }
    }

    #[test]
    fn daily_and_interval() {
        let from = NaiveDate::from_ymd_opt(2026, 12, 20).unwrap();
        assert_eq!(
            next_due_date(&base_rule(RecurrenceFrequency::Daily, 3), from),
            Some("2026-12-23".into())
        );
    }

    #[test]
    fn weekly_specific_days_wraps_to_next_interval_week() {
        // 2026-12-23 is Wednesday (3)
        let wed = NaiveDate::from_ymd_opt(2026, 12, 23).unwrap();
        let mut rule = base_rule(RecurrenceFrequency::Weekly, 1);
        rule.days_of_week = vec![1, 5]; // Mon, Fri
        assert_eq!(next_due_date(&rule, wed), Some("2026-12-25".into()));

        // From Friday (5), next is Monday (1) next week
        let fri = NaiveDate::from_ymd_opt(2026, 12, 25).unwrap();
        assert_eq!(next_due_date(&rule, fri), Some("2026-12-28".into()));
    }

    #[test]
    fn monthly_clamps_month_end() {
        let jan31 = NaiveDate::from_ymd_opt(2026, 1, 31).unwrap();
        assert_eq!(
            next_due_date(&base_rule(RecurrenceFrequency::Monthly, 1), jan31),
            Some("2026-02-28".into())
        );
    }

    #[test]
    fn respects_end_date() {
        let from = NaiveDate::from_ymd_opt(2026, 12, 20).unwrap();
        let mut rule = base_rule(RecurrenceFrequency::Daily, 5);
        rule.end_date = Some("2026-12-22".into());
        assert_eq!(next_due_date(&rule, from), None);
    }
}
