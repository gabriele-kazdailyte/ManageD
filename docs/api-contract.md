# API Contract — Alpha

Exact wire shapes for REST and the hub. Backend and frontend both build against this — if a shape needs to change, update it here first, then tell the other side.

Types: `uuid` = string, `datetime` = ISO 8601 string, UTC, `templateType` = enum name as a string (`"Todo"`, `"Note"`, or `"FlowChart"`), never its numeric value. `"type | null"` inside a JSON block is schema notation for an optional/nullable field, not a literal value to send.

## REST

### Sessions

Logging in or registering sets a `manageD.session` cookie. The browser sends it with every request by itself, so the frontend never handles it: the cookie is `HttpOnly` (page scripts can't read it) and `SameSite=Strict` (it isn't sent on requests that start on another site). It lasts 7 days, renewed while the app is used, and survives closing the browser. It holds only the user ID, encrypted and signed by the server, so it can't be read or edited.

**Every endpoint needs the cookie** except register, login and logout (and the `/health/*` checks). Without a valid session the answer is a `401` with an empty body, and the hub refuses to connect. The server takes the user from the cookie: no request says who the caller is, so nobody can act as someone else by sending their ID.

### `POST /api/users`

Registers a user and logs them in (sets the session cookie).

Request:
```json
{ "username": "string", "password": "string", "displayName": "string" }
```
- `username`: 3–32 characters, only ASCII letters, digits and `_`. Unique regardless of case: `Marius` and `marius` can't both exist. Returned with the capitals it was registered with.
- `password`: 8–128 characters. Not trimmed.
- `displayName`: required, at most 32 characters, any characters (spaces and accents are fine). Not unique.

Response `201` with a `Location` header pointing at `GET /api/users/{id}`:
```json
{ "id": "uuid", "username": "string", "displayName": "string" }
```
A taken username is a `409` with `detail` `"That username is already taken."`. Too many attempts from one address is a `429`, see Errors.

### `POST /api/users/login`

Logs in: on success, sets the session cookie.

Request:
```json
{ "username": "string", "password": "string" }
```
`username` matches regardless of case, `password` must match exactly.

Response `200`:
```json
{ "id": "uuid", "username": "string", "displayName": "string" }
```
A wrong password and an unknown username both give the same `401` with `detail` `"Wrong username or password."`, so the reply never reveals which usernames exist, and no cookie is set. Too many attempts from one address is a `429`.

### `POST /api/users/logout`

Clears the session cookie. No request body. Response `204`, also when there was no session, so logging out twice isn't an error.

### `GET /api/users/me`

Returns the logged-in user. The frontend calls it on startup to find out whether it has a session.

Response `200`:
```json
{ "id": "uuid", "username": "string", "displayName": "string" }
```
No valid session is a `401` with an empty body. If the session's user has been deleted, it's also a `401`, and the cookie is cleared.

### `GET /api/users/{id}`

Any logged-in user can look up any user. `id` must be a uuid; anything else is a `404`.

Response `200`:
```json
{ "id": "uuid", "username": "string", "displayName": "string" }
```
No user response ever includes the password or its hash.

### `POST /api/workspaces`

Creates a workspace with the logged-in user as its first member and its owner.

Request:
```json
{ "name": "string" }
```
Response `201`:
```json
{ "id": "uuid", "name": "string", "ownerId": "uuid" }
```

### `GET /api/workspaces`

Lists the workspaces the logged-in user is a member of. `ownerId` is the owner's user id, or `null` for a workspace made before owners existed (any member can manage those).

Response `200`:
```json
[
  { "id": "uuid", "name": "string", "ownerId": "uuid | null" }
]
```

### `GET /api/workspaces/{id}/members`

Lists the workspace's members, sorted by display name. Only members can see them: for anyone else it's the same `404` as a workspace that doesn't exist, so a guessed ID reveals nothing.

Response `200`:
```json
[
  { "id": "uuid", "displayName": "string", "isOwner": false }
]
```

### `POST /api/workspaces/{id}/members`

Adds a user to the workspace by username. Only the owner can add people: another member gets a `403` with `detail` `"Only the workspace owner can do that."`. The lookup ignores capitals and surrounding spaces, like login. Adding someone who is already a member is not an error, so the same request can safely be sent twice.

Request:
```json
{ "username": "string" }
```
`username` is required and at most 32 characters, otherwise `400`.

Response `201` (the user was added) or `200` (the user was already a member):
```json
{ "id": "uuid", "displayName": "string", "isOwner": false }
```

A missing workspace or user is a `404` with a `detail` message saying which one (`"Workspace not found."` / `"No user with that username exists."`), see Errors. A workspace the caller isn't a member of counts as missing.

### `DELETE /api/workspaces/{id}`

Only the owner can delete the workspace. Response: `204`, empty body. Another member gets a `403` with `detail` `"Only the workspace owner can do that."`, and a missing workspace, or one the caller isn't a member of, is a `404`.

### `GET /api/assets/presets`

Lists the server-defined presets a new asset can be seeded from (via `presetName` on the hub's `CreateAsset`). `itemCount` is how many items the preset would add.

Response `200`:
```json
[
  { "name": "string", "itemCount": 0 }
]
```

Assets themselves are created, read and deleted through the hub, see below.

### Errors

- Validation failure (e.g. empty `name` or `displayName`, a username with a space, a short password): `400`, framework-default `application/problem+json` body.
- Taken username on register: `409`, `application/problem+json` body with a `detail` message.
- Failed login: `401`, `application/problem+json` body with a `detail` message.
- Missing or invalid session (every endpoint but register, login and logout): `401`, empty body.
- Rate limit: register and login are limited per IP address (by default 10 registers and 5 logins a minute, set under `RateLimits` in appsettings). Going over gives a `429` with an empty body.
- A member who isn't the owner deleting the workspace or adding a member: `403`, `application/problem+json` body with a `detail` message.
- Missing workspace/user, or a workspace the caller isn't a member of: `404`, empty body. The exception is `POST /api/workspaces/{id}/members`, where either the workspace or the user can be missing: its `404` has an `application/problem+json` body whose `detail` says which one.

## Hub — `/hubs/workspace`

Connecting needs the session cookie; without one, the negotiate request is a `401` and the connection never opens. The cookie is checked only when the connection opens, so a connection that was open before logging out stays open until it closes. One group per workspace. Types shared by several shapes below:

```json
// item
{ "id": "uuid", "text": "string", "isDone": false, "order": 0, "deadlineDate": "date | null", "completedDate": "date | null" }
// asset — x and y are canvas coordinates in pixels, sizeX and sizeY the card size (0 = auto), zPos the stacking order
{ "id": "uuid", "title": "string", "templateType": "templateType", "x": 0, "y": 0, "sizeX": 0, "sizeY": 0, "zPos": 0, "items": [ item ] }
// delta — every part optional; only what changed
{
  "title": "string | null",
  "x": "number | null",
  "y": "number | null",
  "sizeX": "number | null",
  "sizeY": "number | null",
  "zPos": "int | null",
  "added": [ item ],
  "updated": [ {
    "id": "uuid",
    "text": "string | null",
    "isDone": "bool | null",
    "order": "int | null",
    "deadlineDate": "date | null",
    "clearDeadline": false,
    "completedDate": "date | null",
    "clearCompletedDate": false
  } ],
  "deleted": [ "uuid" ]
}
```

Field meanings: `asset.x` and `asset.y` are canvas coordinates in pixels (any finite number, negative included) and can be changed independently in an asset delta. `asset.sizeX` and `asset.sizeY` are the card size in pixels: `0` means auto (the client sizes the card to its content), otherwise a finite number from 160 to 1200; anything else is rejected with an invalid delta and nothing in the delta is applied. `asset.zPos` is the stacking order, any integer, higher on top. A new asset is created on top of its workspace (highest `zPos` + 1). All three can also be changed independently in an asset delta, last write wins. `item.text` is non-empty, at most 200 characters. `item.order` is the position, ascending; duplicates are allowed and tie-break by `id`. `item.deadlineDate` and `item.completedDate` are optional calendar dates in `YYYY-MM-DD` format. Completion dates are recorded by the server in UTC when an item is marked done and cleared when reopened. The UI shows a green filled circle for completion on or before the deadline, yellow for late completion, red for an overdue unfinished item, and a hollow circle for an unfinished item whose deadline has not passed. In `added`, `id` is a new uuid generated by the client. In `updated`, a field that is `null` or omitted is left unchanged, not cleared; set `clearDeadline` to `true` to remove a deadline. Completion dates can only change with `isDone`. A change cannot set and clear either date at the same time.

### Client → Server (invoked by name, args in order)

| Method | Args |
|---|---|
| `JoinWorkspace` | `workspaceId: uuid` — joins as the logged-in user and returns the workspace state, see below |
| `LeaveWorkspace` | `workspaceId: uuid` |
| `CreateAsset` | `workspaceId: uuid, title: string, templateType: templateType \| null, presetName: string \| null` — `templateType` `null` means `Todo`; `presetName` `null` means an empty asset, a known name seeds the asset with that template's items, an unknown name throws a `HubException` |
| `CreateAssetAt` | `workspaceId: uuid, title: string, templateType: templateType \| null, presetName: string \| null, x: number \| null, y: number \| null` — same as `CreateAsset`, and the new asset is placed at `x`, `y` (`null` means 0; a non-finite number throws a `HubException`). `CreateAsset` is unchanged and creates at (0,0); SignalR needs the exact argument count, so a position can't be an optional extra argument on it |
| `UpdateAsset` | `assetId: uuid, delta: delta` |
| `DeleteAsset` | `assetId: uuid` |

`JoinWorkspace` return value, sent only to the caller:
```json
{
  "assets": [ asset ],
  "viewers": [ { "userId": "uuid", "displayName": "string" } ]
}
```
The connection joins the group before the state is read. Call it on every connect and reconnect, and replace local state with the result. Events that arrive before the call returns may be newer than the result: buffer them and apply them afterwards. Applying is idempotent — an `added` item whose `id` the client already has is ignored.

`UpdateAsset` applies the whole delta in one transaction. Entries that refer to an item not in the asset are skipped, not errors. Send a delta on commit, not per keystroke.

### Server → Client (event name, payload)

`AssetCreated` (`asset.items` holds the seeded items, or is empty):
```json
{ "asset": asset }
```

`AssetUpdated` (`delta` is what was actually applied, with skipped entries removed; applying it twice is harmless):
```json
{ "assetId": "uuid", "delta": delta }
```

`AssetDeleted`:
```json
{ "assetId": "uuid" }
```

`UserJoined`:
```json
{ "userId": "uuid", "displayName": "string" }
```

`UserLeft`:
```json
{ "userId": "uuid" }
```

### Errors

A `JoinWorkspace` by a user who isn't a member of the workspace, any other method called from a connection that hasn't joined the workspace, a method call against a missing workspace/asset, or one that fails validation (empty or over-long `text`, a new item whose `id` already exists, an unknown `presetName`), throws a `HubException` with a message — the client's invocation call rejects, caller only. The client discards its optimistic change and calls `JoinWorkspace` again to resync.
