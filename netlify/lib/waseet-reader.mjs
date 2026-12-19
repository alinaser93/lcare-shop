// Private Node worker only. See https://al-waseet.com/apis-main/index sections 01, 06 and 07.
// Never mount this as a customer-facing endpoint. Queries contain an API token.
import { setTimeout as wait } from 'node:timers/promises';

const base = 'https://api.alwaseet-iq.net/v1/merchant/';
const stages = new Set(['registered', 'picked_up', 'sorting', 'out_for_delivery',
  'delivered', 'issue', 'returning', 'returned']);
const numeric = value => typeof value === 'string' ? value :
  Number.isSafeInteger(value) ? String(value) : '';
const shipmentId = value => /^[1-9][0-9]{0,17}$/.test(numeric(value)) ? numeric(value) : '';
const statusId = value => /^(?:0|[1-9][0-9]{0,8})$/.test(numeric(value)) ? numeric(value) : '';
const label = value => typeof value === 'string' && value.length <= 180 ?
  value.normalize('NFC').replace(/\s+/gu,' ').trim() : '';
const validSecret = value => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(value);
const form = fields => {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  return body;
};
const requireValid = (value, message = 'Waseet response invalid') => {
  if (!value) throw new Error(message);
};

// A timezone-free carrier timestamp requires a confirmed time offset. Never
// infer the source time from the customer's device or the worker environment.
function updatedAt(value, offset) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)(Z|[+-]\d\d:\d\d)?$/.exec(value);
  if (!match) return null;
  const [, day, time, zone] = match;
  const wall = day+'T'+time;
  const check = Date.parse(wall+'Z');
  if (!Number.isFinite(check) || new Date(check).toISOString().slice(0,19) !== wall) return null;
  const instant = Date.parse(wall+(zone || offset));
  return Number.isFinite(instant) && instant <= Date.now()+60000 ? new Date(instant).toISOString() : null;
}

// Map each external ID to exactly one internal order via trusted, previously
// approved records. Name, phone, basket and amount are never identity keys.
export function checkedBindings(rows) {
  requireValid(Array.isArray(rows), 'Expected server-side shipment bindings');
  const seen = new Set(), ids = new Set();
  return rows.map(row => {
    const ref = row?.orderRef, id = shipmentId(row?.shipmentId);
    requireValid(typeof ref === 'string' && /^ord_[a-f0-9]{24}$/.test(ref) && id &&
      !seen.has(ref) && !ids.has(id), 'Invalid or ambiguous shipment binding');
    seen.add(ref);
    ids.add(id);
    return {orderRef:ref, id};
  });
}

// Require the operator's allowlist to agree with the carrier's current
// dictionary. Do not infer terminal states from numerical IDs or free text.
function stageMap(rows) {
  requireValid(Array.isArray(rows) && rows.length > 0, 'Approve carrier status mappings first');
  const rules = new Map();
  for (const row of rows) {
    const id = statusId(row?.id), source = label(row?.label);
    requireValid(id && source && stages.has(row.status) && !rules.has(id),
      'Invalid or repeated carrier status mapping');
    const aliases = row.orderLabels ?? [];
    requireValid(Array.isArray(aliases) && aliases.length <= 6 && aliases.every(value => label(value)),
      'Invalid alternative status wording');
    rules.set(id, {source, status:row.status, labels:new Set([source, ...aliases.map(label)])});
  }
  return rules;
}

/**
 * Supply a server-managed merchant-user token OR dedicated username/password.
 * One instance per worker, one worker per credential. No scheduling or writes.
 * Instantiate again after credential rotation or a rejected session.
 */
export function createWaseetReader({token, username, password}, {fetchImpl=globalThis.fetch, sleep=wait}={}) {
  requireValid(token === undefined ? validSecret(username) && validSecret(password) :
    validSecret(token) && username === undefined && password === undefined, 'Missing or ambiguous Waseet login');
  let access = token;
  let latestStart = 0, queue = Promise.resolve();

  // Serialize API calls and keep below the documented 30 calls per 30 s per user.
  function request(path, fields, signal) {
    const work = queue.then(async () => {
      const delay = latestStart + 1100 - Date.now();
      signal?.throwIfAborted();
      if (delay > 0) await sleep(delay, undefined, {signal});
      signal?.throwIfAborted();
      latestStart = Date.now();
      try {
        const url = new URL(path, base);
        if (path !== 'login') url.searchParams.set('token', access);
        const response = await fetchImpl(url, {
          method:fields ? 'POST' : 'GET', body:fields ? form(fields) : undefined,
          redirect:'error', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
          signal:signal || AbortSignal.timeout(10000), headers:{Accept:'application/json'}
        });
        requireValid(response.ok && !response.redirected);
        signal?.throwIfAborted();
        const reply = await response.json();
        signal?.throwIfAborted();
        requireValid(reply?.status === true && reply.errNum === 'S000');
        return reply.data;
      } catch {
        // Never forward response text or transport exceptions containing a token,
        // contact information, invoice links or parcel details into logs.
        throw new Error('Waseet request failed. Check access and retry on the next run.');
      }
    });
    queue = work.then(() => {}, () => {});
    return work;
  }

  let session;
  async function authenticate(signal) {
    if (access) return;
    session ??= request('login', {username, password}, signal).then(data => {
      requireValid(validSecret(data?.token));
      access = data.token;
    });
    await session;
  }

  async function statusCatalog(signal) {
    await authenticate(signal);
    const data = await request('statuses', undefined, signal);
    requireValid(Array.isArray(data) && data.length);
    const seen = new Set();
    return data.map(row => {
      const id = statusId(row?.id), name = label(row?.status);
      requireValid(id && name && !seen.has(id));
      seen.add(id);
      return {id, label:name};
    });
  }

  let dictionary, catalogUntil=0;
  async function checkShipments(bindings, {approvedStatuses, sourceOffset, signal}={}) {
    const pending = checkedBindings(bindings);
    if (!pending.length) return {updates:[], skipped:[]};
    const rules = stageMap(approvedStatuses);
    requireValid(['+03:00', '+00:00'].includes(sourceOffset), 'Confirm the carrier timezone first');
    if (!dictionary || Date.now() >= catalogUntil) {
      dictionary = new Map((await statusCatalog(signal)).map(row => [row.id, row.label]));
      catalogUntil = Date.now() + 5 * 60000;
    }
    const current = dictionary;
    const updates = [], skipped = [];
    for (let i=0; i<pending.length; i+=25) {
      const batch = pending.slice(i, i+25);
      const expected = new Set(batch.map(row => row.id));
      const response = await request('get-orders-by-ids-bulk', {ids:[...expected].join(',')}, signal);
      requireValid(Array.isArray(response) && response.length <= expected.size);
      const mapped = new Map();
      for (const row of response) {
        const id = shipmentId(row?.id);
        requireValid(expected.has(id) && !mapped.has(id) &&
          (row.qr_id == null || shipmentId(row.qr_id) === id));
        const code = statusId(row.status_id), rule = rules.get(code);
        const updated_at = updatedAt(row.updated_at, sourceOffset);
        if (!rule || current.get(code) !== rule.source || !rule.labels.has(label(row.status)))
          mapped.set(id, {reason:'unmapped_status'});
        else if (!updated_at)
          mapped.set(id, {reason:'unverified_time'});
        else
          mapped.set(id, {shipment:{carrier:'alwaseet', status:rule.status, updated_at}});
      }
      for (const {id, orderRef} of batch) {
        const item = mapped.get(id) || {reason:'missing_order'};
        if (item.shipment) updates.push({orderRef, shipment:item.shipment});
        else skipped.push({orderRef, reason:item.reason});
      }
    }
    return {updates, skipped};
  }
  return {statusCatalog, checkShipments};
}
