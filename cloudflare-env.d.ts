declare namespace Cloudflare {
  interface Env {
    CONNECTORS?: import('./lib/connector-contract.mjs').ConnectorBinding;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
