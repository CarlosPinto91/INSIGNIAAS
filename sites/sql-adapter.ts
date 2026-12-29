import { ColumnTypeEnum as T, DriverAdapterError } from "@prisma/driver-adapter-utils";

/** SQLite real en WASM; cada solicitud tiene su conexión y sus transacciones. */
export class SqliteAdapter {
  provider = "sqlite" as const;
  adapterName = "insignias-sqlite-wasm";
  dirty = false;
  private tipos = new Map<string, number>();
  constructor(
    public sqlite: any,
    private readonly escribirCopia: (ruta: string, bytes: Uint8Array) => Promise<void>,
  ) {
    const tables =
      sqlite.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values ?? [];
    for (const [name] of tables) {
      for (const col of sqlite.exec(`PRAGMA table_info("${String(name).replaceAll('"', '""')}")`)[0]
        ?.values ?? []) {
        const declared = String(col[2]).toUpperCase();
        this.tipos.set(
          col[1],
          declared.includes("DATE")
            ? T.DateTime
            : declared === "BOOLEAN"
              ? T.Boolean
              : declared === "BLOB"
                ? T.Bytes
                : declared.includes("INT")
                  ? T.Int32
                  : ["REAL", "FLOAT", "DOUBLE"].includes(declared)
                    ? T.Double
                    : T.Text,
        );
      }
    }
    sqlite.run("PRAGMA foreign_keys=ON");
  }
  async connect(): Promise<any> {
    return this;
  }
  getConnectionInfo() {
    return { supportsRelationJoins: false };
  }
  async queryRaw(query: any) {
    const vacuum = /^VACUUM INTO '((?:[^']|'')+)'/i.exec(query.sql);
    if (vacuum) {
      await this.escribirCopia(vacuum[1].replaceAll("''", "'"), this.sqlite.export());
      this.sqlite.run("PRAGMA foreign_keys=ON");
      return { columnNames: [], columnTypes: [], rows: [] };
    }
    let statement: any;
    try {
      const adaptarParametro = (arg: any, i: number) => {
        const type = query.argTypes?.[i]?.scalarType;
        if (arg === null) return null;
        if (type === "datetime") return new Date(arg).getTime();
        if (type === "bytes" && typeof arg === "string")
          return new Uint8Array(Buffer.from(arg, "base64"));
        if (typeof arg === "boolean") return arg ? 1 : 0;
        if (typeof arg === "bigint" || ["int", "float", "decimal", "bigint"].includes(type))
          return Number(arg);
        return arg;
      };
      const args = query.args.map(adaptarParametro);
      statement = this.sqlite.prepare(query.sql);
      statement.bind(args);
      const columnNames = statement.getColumnNames();
      const rows: any[][] = [];
      while (statement.step()) rows.push(statement.get());
      const columnTypes = columnNames.map((name: string, index: number) => {
        if (this.tipos.has(name)) return this.tipos.get(name)!;
        const value = rows.find((r) => r[index] != null)?.[index];
        return typeof value === "string"
          ? T.Text
          : value instanceof Uint8Array
            ? T.Bytes
            : T.UnknownNumber;
      });
      if (!/^\s*(SELECT|PRAGMA|BEGIN|COMMIT|ROLLBACK)/i.test(query.sql)) this.dirty = true;
      return {
        columnNames,
        columnTypes,
        rows: rows.map((r) =>
          r.map((v, i) =>
            v === null
              ? null
              : columnTypes[i] === T.DateTime && typeof v === "number"
                ? new Date(v).toISOString()
                : v instanceof Uint8Array
                  ? Array.from(v)
                  : v,
          ),
        ),
      };
    } catch (e: any) {
      if (/UNIQUE constraint failed/.test(e.message))
        throw new DriverAdapterError({
          kind: "UniqueConstraintViolation",
          constraint: {
            fields: e.message
              .split(": ")[1]
              ?.split(", ")
              .map((x: string) => x.split(".").pop()),
          },
        });
      if (/FOREIGN KEY constraint failed/.test(e.message))
        throw new DriverAdapterError({
          kind: "ForeignKeyConstraintViolation",
          constraint: { foreignKey: {} },
        });
      throw e;
    } finally {
      statement?.free();
    }
  }
  async executeRaw(query: any) {
    await this.queryRaw(query);
    return this.sqlite.getRowsModified();
  }
  async executeScript(script: string) {
    this.sqlite.run(script);
    this.dirty = true;
  }
  async startTransaction(): Promise<any> {
    this.sqlite.run("BEGIN");
    return {
      provider: this.provider,
      adapterName: this.adapterName,
      options: { usePhantomQuery: false },
      queryRaw: this.queryRaw.bind(this),
      executeRaw: this.executeRaw.bind(this),
      commit: async () => {},
      rollback: async () => {},
    };
  }
  async dispose() {
    this.sqlite.close();
  }
}
