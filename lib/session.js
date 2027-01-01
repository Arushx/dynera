import {
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import * as vercel from "@vercel/blob";
import { J } from "./auth.js";
import { MEMBERS, SHELF_OWNERS } from "./members.js";

// Sign-in sessions and the private files that belong to one account.
const DAY = 864e5, VERSION = 1;
export const LIFE = 60 * DAY;

const HOSTS = {
  "dynera-seven.vercel.app": "https://dynera-seven.vercel.app",
};

/* ---------- which site this is ---------- */

export function site(req) {
  let h = "";

  try {
    h = new URL(
      req.url,
      "https://" + (req.headers.get("host") || "none.invalid")
    ).host.toLowerCase();
  } catch {
    return null;
  }

  if (Object.hasOwn(HOSTS, h)) {
    return { origin: HOSTS[h], secure: true };
  }

  if (
    !["production", "preview"].includes(process.env.VERCEL_ENV) &&
    /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(h)
  ) {
    return { origin: "http://" + h, secure: false };
  }

  return null;
}

export const ready = req =>
  !!(
    process.env.DISCORD_CLIENT_ID &&
    process.env.DISCORD_CLIENT_SECRET &&
    (!req || site(req))
  );

// Requests that change something must come from this site's own pages.
export function foreign(req) {
  const s = site(req);
  const o = req.headers.get("origin");
  const f = req.headers.get("sec-fetch-site");

  return s &&
    (o || f) &&
    (!o || o === s.origin) &&
    (!f || f === "same-origin") &&
    /^application\/json\b/i.test(
      req.headers.get("content-type") || ""
    )
    ? null
    : J(
        {
          error: "That request came from another site, so it was refused.",
        },
        403
      );
}

export async function body(req, max) {
  const no = (m, s) => ({
    no: J({ error: m, final: true }, s),
  });

  if (+req.headers.get("content-length") > max) {
    return no("That is too big to save.", 413);
  }

  const bits = [];
  let n = 0;

  if (req.body) {
    for await (const b of req.body) {
      n += b.length;

      if (n > max) {
        return no("That is too big to save.", 413);
      }

      bits.push(b);
    }
  }

  try {
    const b = JSON.parse(Buffer.concat(bits).toString("utf8"));

    if (b && typeof b === "object" && !Array.isArray(b)) {
      return { b };
    }
  } catch {}

  return no("That request could not be read.", 400);
}

/* ---------- signed cookies ---------- */

const key = use =>
  Buffer.from(
    hkdfSync(
      "sha256",
      process.env.DISCORD_CLIENT_SECRET,
      "dynera-chronicle",
      `${use}-v${VERSION}`,
      32
    )
  );

const mac = (use, t) =>
  createHmac("sha256", key(use)).update(t).digest();

const b64 = v => Buffer.from(v).toString("base64url");

export const equal = (a, b) =>
  timingSafeEqual(
    createHash("sha256").update(String(a)).digest(),
    createHash("sha256").update(String(b)).digest()
  );

export const seal = (use, o) => {
  const t = b64(JSON.stringify(o));
  return t + "." + b64(mac(use, t));
};

export function unseal(use, s) {
  const m = /^([\w-]{1,3000})\.([\w-]{43})$/.exec(s || "");

  if (!m || !equal(b64(mac(use, m[1])), m[2])) {
    return null;
  }

  try {
    const o = JSON.parse(
      Buffer.from(m[1], "base64url").toString("utf8")
    );

    return o &&
      o.v === VERSION &&
      Number.isFinite(o.e) &&
      o.e > Date.now()
      ? o
      : null;
  } catch {
    return null;
  }
}

const cname = (s, n) =>
  (s.secure ? "__Host-" : "") + "dynera-" + n;

export const cookie = (req, n, value, ms) => {
  const s = site(req);

  return `${cname(s, n)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(ms / 1000)}${s.secure ? "; Secure" : ""}`;
};

export function jar(req, n) {
  const s = site(req);
  const want = s && cname(s, n);

  for (const p of (req.headers.get("cookie") || "").split(";")) {
    const i = p.indexOf("=");

    if (i > 0 && p.slice(0, i).trim() === want) {
      return p.slice(i + 1).trim();
    }
  }

  return "";
}

export const issue = (req, uid, name) =>
  cookie(
    req,
    "session",
    seal("session", {
      v: VERSION,
      u: uid,
      n: String(name).slice(0, 60),
      e: Date.now() + LIFE,
    }),
    LIFE
  );

export const clear = (req, n = "session") =>
  cookie(req, n, "", 0);

// Who the sign-in cookie names, without reading any file. An account deleted elsewhere still passes this.
export const signed = req => {
  const s = ready(req) && unseal("session", jar(req, "session"));
  return s && /^[a-f0-9]{40}$/.test(s.u) ? s : null;
};

// The signed-in person and their index file, or null.
export async function who(req) {
  if (!ready(req)) return null;

  const s = unseal("session", jar(req, "session"));

  if (!s || !/^[a-f0-9]{40}$/.test(s.u)) {
    return null;
  }

  const { data, etag } = await read(home(s.u));

  return data && s.e - LIFE >= data.made
    ? {
        uid: s.u,
        name: data.name || s.n,
        index: data,
        etag,
      }
    : null;
}

// The name is only ever for that person to see.
export const user = async req => {
  const w = await who(req);
  return w ? { uid: w.uid, name: w.name } : null;
};

// True when a JSON POST came from this site's own pages.
export const sameSite = req => !foreign(req);

/* ---------- private files ---------- */

let blob = vercel;

export const useBlob = b => {
  blob = b || vercel;
};

const taken = e =>
  e instanceof vercel.BlobPreconditionFailedError ||
  e?.name === "BlobPreconditionFailedError" ||
  /already exists|precondition/i.test(e?.message || "");

const tag = e => String(e || "").replace(/^W\//, "") || null;

export async function read(file) {
  const r = await blob.get(file, {
    access: "private",
    useCache: false,
  });

  if (!r || !r.stream) {
    return { data: null, etag: null };
  }

  return {
    data: JSON.parse(await new Response(r.stream).text()),
    etag: tag(r.blob.etag),
  };
}

// Writes only if the file is still the version the caller knows.
export async function write(file, data, ifMatch) {
  try {
    return tag(
      (
        await blob.put(file, JSON.stringify(data), {
          access: "private",
          contentType: "application/json",
          cacheControlMaxAge: 60,
          ...(ifMatch ? { allowOverwrite: true, ifMatch } : {}),
        })
      ).etag
    );
  } catch (e) {
    if (
      taken(e) ||
      (ifMatch && e?.name === "BlobNotFoundError")
    ) {
      return null;
    }

    throw e;
  }
}

export async function change(file, fn) {
  for (let i = 0; i < 6; i++) {
    const { data, etag } = await read(file);
    const next = await fn(data);

    if (next === undefined) return data;

    if (await write(file, next, etag)) return next;

    await new Promise(r =>
      setTimeout(r, 40 * i + Math.random() * 60)
    );
  }

  throw Error("busy");
}

// Pictures. They never change once saved, so storage's own cache may answer for them.
export const putFile = (file, data, contentType) =>
  blob.put(file, data, {
    access: "private",
    contentType,
    cacheControlMaxAge: 31536000,
  });

export async function getFile(file) {
  const r = await blob.get(file, { access: "private" });

  return r?.stream
    ? Buffer.from(await new Response(r.stream).arrayBuffer())
    : null;
}

export const drop = async files => {
  for (let i = 0; i < files.length; i += 100) {
    await blob.del(files.slice(i, i + 100));
  }
};

export async function under(prefix) {
  const o = [];
  let cursor;

  do {
    const r = await blob.list({
      prefix,
      cursor,
      limit: 1000,
    });

    o.push(...r.blobs.map(b => b.pathname));
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);

  return o;
}

export const home = uid => `user/${uid}/index.json`;

// Turns a Discord ID into a site-specific pseudonym.
export async function pseudonym(id) {
  const d = await change("user/key.json", d =>
    d?.key
      ? undefined
      : { key: randomBytes(32).toString("base64url") }
  );

  return createHmac("sha256", Buffer.from(d.key, "base64url"))
    .update("discord:" + id)
    .digest("hex")
    .slice(0, 40);
}

// Accounts that can skip the passphrase.
let list = null;

export const isMember = async uid => {
  list ??= Promise.all(MEMBERS.map(pseudonym))
    .then(a => new Set(a))
    .catch(e => {
      list = null;
      throw e;
    });

  return (await list).has(uid);
};

// The private rulebooks open for these accounts and nobody else.
export const MY_ACCOUNTS = SHELF_OWNERS;

let shelf = null;

export const isOwner = async uid => {
  shelf ??= Promise.all(MY_ACCOUNTS.map(pseudonym)).catch(e => {
    shelf = null;
    throw e;
  });

  return !!uid && (await shelf).includes(uid);
};

export async function shelfFile(name) {
  const r = await blob.get(`shelf/${name}.json.gz`, {
    access: "private",
    useCache: false,
  });

  return r?.stream
    ? Buffer.from(await new Response(r.stream).arrayBuffer())
    : null;
}

export const member = async req => {
  const w = await who(req);
  return !!w && await isMember(w.uid);
};

export const ensure = uid =>
  change(home(uid), d =>
    d
      ? undefined
      : {
          v: 1,
          made: Date.now(),
          name: "",
          settings: {},
          characters: {},
          homebrew: null,
          games: null,
        }
  );

