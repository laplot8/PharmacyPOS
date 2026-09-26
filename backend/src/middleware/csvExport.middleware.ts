import { NextFunction, Request, Response } from 'express';
import { Parser } from 'json2csv';

/**
 * Adds CSV export to any JSON-returning route with `?format=csv`, without touching each report
 * handler individually — every report controller already responds with `{success, data, meta}`;
 * this just intercepts `res.json` and re-encodes `data` as CSV when asked. Falls back to normal
 * JSON silently if `data` isn't a flat array (e.g. the single-object profit/inventory-valuation
 * reports) since there's no sensible row-per-record CSV for those.
 */
export function csvExportable(filenameBase: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.query.format !== 'csv') {
      next();
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = (body: { data?: unknown }) => {
      if (!Array.isArray(body?.data) || body.data.length === 0) {
        return originalJson(body);
      }
      try {
        const parser = new Parser();
        const csv = parser.parse(body.data);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}-${Date.now()}.csv"`);
        res.status(200).send(csv);
        return res;
      } catch {
        return originalJson(body);
      }
    };
    next();
  };
}
