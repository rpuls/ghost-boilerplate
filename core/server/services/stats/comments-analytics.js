"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommentsAnalyticsService = void 0;
exports.parseCommentsStatsRange = parseCommentsStatsRange;
exports.getInterval = getInterval;
exports.getCommentsStatsWindow = getCommentsStatsWindow;
const errors_1 = __importDefault(require("@tryghost/errors"));
const zod_1 = require("zod");
const filters_1 = require("../../lib/filters");
const time_1 = require("#support/time");
// Calendar dates are YYYY-MM-DD; database datetimes are UTC "YYYY-MM-DD HH:mm:ss"
const toDatetime = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const countDays = (dateFrom, dateTo) => (0, time_1.daysBetween)(dateFrom, dateTo) + 1;
/** Half-open database bounds of inclusive local dates */
function localDateBounds(dateFrom, dateTo, timezone) {
    return {
        from: toDatetime((0, time_1.startOfLocalDay)(dateFrom, timezone)),
        to: toDatetime((0, time_1.startOfLocalDay)((0, time_1.addDays)(dateTo, 1), timezone)),
    };
}
const MAX_RANGE_DAYS = 3660;
// Admin shows the top 25. Larger limits are capped by the API's maxLimitCap
// (optimization:maxLimit, 100 by default), like every other endpoint.
const DEFAULT_TOP_LIMIT = 25;
const messages = {
    invalidOptions: 'Invalid comments stats options.',
    reversedDateRange: 'date_from must be on or before date_to.',
    rangeTooLong: `The date range must not exceed ${MAX_RANGE_DAYS} days.`,
    futureDateTo: 'date_to must not be later than tomorrow.',
};
// Tomorrow in UTC is today somewhere, so every site's today is allowed
const latestDateTo = () => (0, time_1.addDays)(new Date().toISOString().slice(0, 10), 1);
// "All time" covers the same span as the longest explicit range
const earliestDateFrom = (dateTo) => (0, time_1.addDays)(dateTo, 1 - MAX_RANGE_DAYS);
const timezoneSchema = zod_1.z
    .string()
    .refine((value) => (0, time_1.resolveTimeZone)(value) !== null, { abort: true })
    .transform((value) => (0, time_1.resolveTimeZone)(value))
    .default('UTC');
// Without date_from the range starts at the first comment ("All time"), at most
// MAX_RANGE_DAYS before date_to
const rangeSchema = zod_1.z
    .object({
    date_from: zod_1.z.iso.date({ abort: true }).optional(),
    date_to: zod_1.z.iso.date({ abort: true }),
    timezone: timezoneSchema,
})
    .superRefine((options, context) => {
    if (options.date_to > latestDateTo()) {
        context.addIssue({ code: 'custom', message: messages.futureDateTo });
    }
    else if (options.date_from === undefined) {
        return;
    }
    else if (options.date_from > options.date_to) {
        context.addIssue({ code: 'custom', message: messages.reversedDateRange });
    }
    else if (countDays(options.date_from, options.date_to) > MAX_RANGE_DAYS) {
        context.addIssue({ code: 'custom', message: messages.rangeTooLong });
    }
})
    .transform(({ date_from: dateFrom, date_to: dateTo, timezone }) => ({
    dateFrom: dateFrom ?? null,
    dateTo,
    timezone,
}));
const topSchema = zod_1.z.object({
    limit: zod_1.z.coerce.number().int().min(1).default(DEFAULT_TOP_LIMIT),
});
const filterSchema = zod_1.z.object({ filter: zod_1.z.custom(filters_1.isCondition).optional() });
const FILTER_FIELDS = new Set([
    'post_id',
    'member_id',
    'html',
    'status',
    'created_at',
    'count.reports',
]);
const FILTER_TRANSFORMS = [(0, filters_1.only)(FILTER_FIELDS), (0, filters_1.alias)({ 'count.reports': 'report_count' })];
const FILTER_TABLES = {
    relations: {
        report_count: {
            type: 'aggregate',
            tableName: 'comment_reports',
            joinFrom: 'comment_id',
            aggregate: { fn: 'count', column: 'comment_reports.id' },
        },
    },
};
// Same NQL parser and SQL compiler as the comments list. The compiler qualifies
// columns with the query's table name, so the queries it filters keep `comments` unaliased.
async function matchingComments(options) {
    const { filter } = parse(filterSchema, options);
    if (!filter) {
        return undefined;
    }
    const query = await filters_1.Filter.resolve(filter, FILTER_TRANSFORMS, {});
    return (builder) => query.querySQL(builder, FILTER_TABLES);
}
function parse(schema, options) {
    const parsed = schema.safeParse(options ?? {});
    if (!parsed.success) {
        throw new errors_1.default.ValidationError({
            message: messages.invalidOptions,
            context: parsed.error.issues.map((issue) => issue.message).join(' '),
        });
    }
    return parsed.data;
}
function parseCommentsStatsRange(options) {
    return parse(rangeSchema, options);
}
// Same bands as Admin's getAggregationStrategy, so the chart never re-buckets
function getInterval(days) {
    if (days > 270) {
        return 'month';
    }
    if (days >= 90) {
        return 'week';
    }
    return 'day';
}
// Weeks start on Sunday, like moment's default locale that Admin charts use
function nextBucketDate(date, interval) {
    if (interval === 'day') {
        return (0, time_1.addDays)(date, 1);
    }
    if (interval === 'week') {
        return (0, time_1.addDays)(date, 7 - new Date(`${date}T00:00:00Z`).getUTCDay());
    }
    const [year, month] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}
// The previous period is as many local days before dateFrom (DST-aligned), cut
// at the same elapsed point while the range runs. Without comparePrevious it is
// empty.
function getCommentsStatsWindow({ dateFrom, dateTo, timezone }, { now = Date.now(), comparePrevious = true } = {}) {
    const days = countDays(dateFrom, dateTo);
    const interval = getInterval(days);
    const endDate = (0, time_1.addDays)(dateTo, 1);
    const buckets = [];
    for (let date = dateFrom; date < endDate; date = nextBucketDate(date, interval)) {
        buckets.push({ date, start: toDatetime((0, time_1.startOfLocalDay)(date, timezone)) });
    }
    const from = (0, time_1.startOfLocalDay)(dateFrom, timezone);
    const to = (0, time_1.startOfLocalDay)(endDate, timezone);
    const previousFrom = comparePrevious ? (0, time_1.startOfLocalDay)((0, time_1.addDays)(dateFrom, -days), timezone) : from;
    const previousTo = now < to ? Math.min(from, Math.max(previousFrom, previousFrom + now - from)) : from;
    return {
        from: toDatetime(from),
        to: toDatetime(to),
        previousFrom: toDatetime(previousFrom),
        previousTo: toDatetime(previousTo),
        interval,
        buckets,
    };
}
// Drivers return DATETIME as a Date or as a "YYYY-MM-DD HH:mm:ss" UTC string
const datetimeMs = (value) => value instanceof Date ? value.getTime() : Date.parse(`${value.replace(' ', 'T')}Z`);
class CommentsAnalyticsService {
    knex;
    memberAvatarImage;
    constructor({ knex, memberAvatarImage, }) {
        this.knex = knex;
        this.memberAvatarImage = memberAvatarImage;
    }
    async getOverview(options) {
        const matching = await matchingComments(options);
        const window = await this.getWindow(parseCommentsStatsRange(options), matching);
        const [periods, series, reported] = await Promise.all([
            this.countPeriods(window, matching),
            this.countSeries(window, matching),
            this.countReported(window, matching),
        ]);
        const current = periods.find((row) => Number(row.is_current) === 1);
        const previous = periods.find((row) => Number(row.is_current) === 0);
        const seriesByBucket = new Map(series.map((row) => [Number(row.bucket), row]));
        const reportedByBucket = new Map(reported.map((row) => [Number(row.bucket), Number(row.reported)]));
        return {
            totals: {
                comments: Number(current?.comments ?? 0),
                commenters: Number(current?.commenters ?? 0),
                reported: [...reportedByBucket].reduce((sum, [bucket, count]) => sum + (bucket >= 0 ? count : 0), 0),
            },
            previous_totals: {
                comments: Number(previous?.comments ?? 0),
                commenters: Number(previous?.commenters ?? 0),
                reported: reportedByBucket.get(-1) ?? 0,
            },
            interval: window.interval,
            series: window.buckets.map(({ date }, index) => {
                const row = seriesByBucket.get(index);
                return {
                    date,
                    comments: Number(row?.comments ?? 0),
                    commenters: Number(row?.commenters ?? 0),
                    reported: reportedByBucket.get(index) ?? 0,
                };
            }),
        };
    }
    async getTopPosts(options) {
        const rows = await this.ranked('post_id', options, await matchingComments(options))
            .join('posts as p', 'p.id', 't.post_id')
            .select('t.post_id', 'p.title', 't.comment_count');
        return {
            data: rows.map((row) => ({
                post_id: row.post_id,
                title: row.title,
                comments: Number(row.comment_count),
            })),
        };
    }
    async getTopCommenters(options) {
        // Email is used only to derive the same avatar as the members list.
        const rows = await this.ranked('member_id', options, await matchingComments(options))
            .join('members as m', 'm.id', 't.member_id')
            .select('t.member_id', 'm.name', 'm.email', 't.comment_count');
        return {
            data: rows.map((row) => ({
                member_id: row.member_id,
                name: row.name,
                avatar_image: this.memberAvatarImage(row.email),
                comments: Number(row.comment_count),
            })),
        };
    }
    // An unbounded range starts on the first comment's local day, so the interval
    // fits the comments that exist. It has nothing to compare against.
    async getWindow(range, matching) {
        if (range.dateFrom !== null) {
            return getCommentsStatsWindow({ ...range, dateFrom: range.dateFrom });
        }
        const earliest = earliestDateFrom(range.dateTo);
        const { from, to } = localDateBounds(earliest, range.dateTo, range.timezone);
        const first = await this.inRange(from, to, matching)
            .min({ first: 'comments.created_at' })
            .first();
        const dateFrom = first?.first
            ? (0, time_1.localDateOf)(datetimeMs(first.first), range.timezone)
            : range.dateTo;
        return getCommentsStatsWindow({ ...range, dateFrom: dateFrom < earliest ? earliest : dateFrom }, { comparePrevious: false });
    }
    // The top `limit` values of the column by comment count, ties broken by id,
    // as subquery `t` for the caller to join
    ranked(column, options, matching) {
        const range = parseCommentsStatsRange(options);
        const { limit } = parse(topSchema, options);
        const { from, to } = localDateBounds(range.dateFrom ?? earliestDateFrom(range.dateTo), range.dateTo, range.timezone);
        const ranking = this.inRange(from, to, matching)
            .whereNotNull(`comments.${column}`)
            .select(`comments.${column}`)
            .count({ comment_count: '*' })
            .groupBy(`comments.${column}`)
            .orderBy([
            { column: 'comment_count', order: 'desc' },
            { column: `comments.${column}`, order: 'asc' },
        ])
            .limit(limit)
            .as('t');
        return this.knex.from(ranking).orderBy([
            { column: 't.comment_count', order: 'desc' },
            { column: `t.${column}`, order: 'asc' },
        ]);
    }
    // Covered by comments(created_at, status, member_id, post_id); MySQL otherwise reads every
    // row through the status index under a status filter. Like Admin, hides only deleted.
    inRange(from, to, matching) {
        const query = this.knex('comments')
            .hintComment('NO_INDEX(comments comments_status_index)')
            .where('comments.created_at', '>=', from)
            .andWhere('comments.created_at', '<', to)
            .andWhere('comments.status', '<>', 'deleted');
        if (matching) {
            matching(query);
        }
        return query;
    }
    // Byte comparison makes MySQL's DISTINCT ~4x faster than its collation; SQLite
    // already compares bytes, and its CAST(... AS BINARY) would coerce to numbers.
    distinctCommenters() {
        const client = String(this.knex.client.config.client);
        return client.startsWith('mysql')
            ? this.knex.raw('COUNT(DISTINCT CAST(comments.member_id AS BINARY)) AS commenters')
            : this.knex.raw('COUNT(DISTINCT comments.member_id) AS commenters');
    }
    // Bucket index for created_at: -1 for the previous period, then 0..n-1.
    // Newest first, since most rows in a range are recent.
    bucketExpression(window) {
        const cases = window.buckets
            .map((_, index) => index)
            .reverse()
            .map(() => 'WHEN comments.created_at >= ? THEN ?');
        const bindings = window.buckets
            .map(({ start }, index) => [start, index])
            .reverse()
            .flat();
        return this.knex.raw(`CASE ${cases.join(' ')} ELSE -1 END AS bucket`, bindings);
    }
    skipPreviousRemainder(query, window) {
        return query
            .where('comments.created_at', '<', window.previousTo)
            .orWhere('comments.created_at', '>=', window.from);
    }
    async countPeriods(window, matching) {
        return await this.inRange(window.previousFrom, window.to, matching)
            .where((builder) => this.skipPreviousRemainder(builder, window))
            .select(this.knex.raw('CASE WHEN comments.created_at >= ? THEN 1 ELSE 0 END AS is_current', [
            window.from,
        ]))
            .count({ comments: '*' })
            .select(this.distinctCommenters())
            .groupBy('is_current');
    }
    async countSeries(window, matching) {
        return await this.inRange(window.from, window.to, matching)
            .select(this.bucketExpression(window))
            .count({ comments: '*' })
            .select(this.distinctCommenters())
            .groupBy('bucket');
    }
    // Driven from comment_reports, which is far smaller than comments. Each
    // comment lands in one bucket, so per-bucket counts sum to the totals.
    async countReported(window, matching) {
        const query = this.knex('comments')
            .join('comment_reports as r', 'r.comment_id', 'comments.id')
            .where('comments.created_at', '>=', window.previousFrom)
            .andWhere('comments.created_at', '<', window.to)
            .andWhere('comments.status', '<>', 'deleted')
            .where((builder) => this.skipPreviousRemainder(builder, window))
            .select(this.bucketExpression(window))
            .countDistinct({ reported: 'r.comment_id' })
            .groupBy('bucket');
        if (matching) {
            matching(query);
        }
        return await query;
    }
}
exports.CommentsAnalyticsService = CommentsAnalyticsService;
