'use strict';

/**
 * Convert Playwright/Chrome JS coverage (V8 functions + ranges) into line
 * coverage with v8-to-istanbul. Coverage is accumulated across all test cases
 * in a run; a line is covered when at least one Istanbul statement that starts
 * on that line was executed.
 */
const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');

let v8toIstanbul;
try {
  v8toIstanbul = require('v8-to-istanbul');
} catch (error) {
  v8toIstanbul = null;
}

function normalize(p) {
  return p.replace(/\\/g, '/').toLowerCase();
}

class CoverageAccumulator {
  constructor(targetFiles) {
    this.targets = (targetFiles || []).map((abs) => ({
      abs,
      rel: path.relative(process.cwd(), abs).replace(/\\/g, '/'),
      all: new Set(),
      covered: new Set(),
    }));
    this.enabled = Boolean(v8toIstanbul) && this.targets.length > 0;
    this.conversionErrors = [];
  }

  _matches(entryUrl, target) {
    let entryPath = '';
    try {
      if (String(entryUrl).startsWith('file:')) entryPath = fileURLToPath(entryUrl);
      else entryPath = decodeURIComponent(new URL(entryUrl).pathname);
    } catch (_) {
      return false;
    }
    const p = normalize(entryPath);
    const rel = normalize(target.rel);
    const abs = normalize(target.abs);
    return p === abs || p.endsWith('/' + rel) || p === rel;
  }

  async add(entries) {
    if (!this.enabled || !Array.isArray(entries)) return;
    for (const target of this.targets) {
      for (const entry of entries) {
        if (!entry || !entry.url || !this._matches(entry.url, target)) continue;
        try {
          const converter = v8toIstanbul(target.abs, 0, { source: entry.source });
          await converter.load();
          converter.applyCoverage(entry.functions || []);
          const dataMap = converter.toIstanbul();
          const fileData = Object.values(dataMap)[0];
          if (!fileData) continue;
          const { statementMap = {}, s = {} } = fileData;
          for (const [id, loc] of Object.entries(statementMap)) {
            const line = loc && loc.start && loc.start.line;
            if (!line) continue;
            target.all.add(line);
            if (Number(s[id]) > 0) target.covered.add(line);
          }
        } catch (error) {
          this.conversionErrors.push(String(error && error.message || error));
        }
      }
    }
  }

  report() {
    const files = this.targets.map((target) => {
      const total = target.all.size;
      const covered = target.covered.size;
      return {
        file: target.rel,
        lines_total: total,
        lines_covered: covered,
        percent: total ? Math.round((covered / total) * 1000) / 10 : 0,
        uncovered_lines: [...target.all].filter((line) => !target.covered.has(line)).sort((a, b) => a - b).slice(0, 200),
      };
    });
    return {
      files,
      enabled: this.enabled,
      conversion_errors: this.conversionErrors.slice(0, 5),
    };
  }
}

module.exports = { CoverageAccumulator };
