import type { Feature } from "./availability";

// Every feature of the console that is not always there, once. The route
// table, the sidebar, the command palette and each page ask this, so they
// agree about what exists.
//
// A page is one entry and so is each action on it that needs more than
// reading the page does. A feature of /api/v1 names the operations it
// calls, and its profiles and least role are read from the platform's
// specification; nothing about them is written here.
//
// A feature the platform does not have is not here. It is added in the
// pull request that builds its page.
const page = (feature: Omit<Feature, "kind">): Feature => ({ kind: "page", ...feature });
const action = (feature: Omit<Feature, "kind">): Feature => ({ kind: "action", ...feature });

// The older commands: local, and only with a project open.
const local = (capability: NonNullable<Feature["capability"]>) => ({
  profiles: ["local"] as const,
  capability,
});

export const FEATURES = {
  // ---- Project and installation ----
  projects: page({ operations: ["listProjects"] }),
  "projects.create": action({ operations: ["createProject"] }),
  "project.settings": action({ operations: ["updateProject"] }),
  "project.delete": action({ operations: ["getProjectDeletionImpact", "deleteProject"] }),
  "project.activity": page({ operations: ["listOperations"] }),
  definition: page(local("workspace")),
  "definition.deploy": page(local("workspace")),
  "definition.package": page(local("project_packaging")),
  "definition.create": action({ profiles: ["local"], capability: "project_creation" }),
  server: page({ operations: ["getServerVersion"] }),

  // ---- Databases ----
  databases: page({ operations: ["listDatabases"] }),
  "databases.create": action({ operations: ["createDatabase"] }),
  "database.connect": page({ operations: ["getDatabaseConnection"] }),
  "database.credentials": action({ operations: ["revealDatabaseCredentials"] }),
  "database.credentials.reset": action({ operations: ["resetDatabaseCredentials"] }),
  "database.compute": action({ operations: ["suspendDatabase", "resumeDatabase"] }),
  "database.roles": page({ operations: ["listRoles"] }),
  "database.roles.manage": action({
    operations: ["createRole", "updateRole", "deleteRole", "resetRolePassword", "setRolePrivileges"],
  }),
  "database.extensions": page({ operations: ["listExtensions"] }),
  "database.extensions.manage": action({ operations: ["enableExtension", "disableExtension"] }),
  "database.backups": page({ operations: ["listBackups", "getBackupSchedule"] }),
  "database.backups.create": action({ operations: ["createBackup"] }),
  "database.backups.restore": action({ operations: ["restoreBackup"] }),
  "database.backups.delete": action({ operations: ["deleteBackup"] }),
  "database.backups.schedule": action({ operations: ["setBackupSchedule"] }),
  "database.settings": action({ operations: ["updateDatabase"] }),
  "database.delete": action({ operations: ["deleteDatabase"] }),
  branches: page({ operations: ["listBranches"] }),
  "branches.create": action({ operations: ["createBranch"] }),
  "branches.manage": action({ operations: ["updateBranch", "suspendBranch", "resumeBranch", "deleteBranch"] }),
  "branches.default": action({ operations: ["setDefaultBranch"] }),

  // ---- Data tools ----
  tables: page({ operations: ["listTables", "getTable", "listTableRows"] }),
  sql: page({ operations: ["runStatement", "getStatement", "cancelStatement"] }),
  "sql.saved": page({ operations: ["listSavedQueries"] }),
  "sql.saved.manage": action({ operations: ["createSavedQuery", "updateSavedQuery", "deleteSavedQuery"] }),
  spark: page({ operations: ["openAnalyticalSession", "runAnalyticalQuery", "getAnalyticalQuery"] }),
  imports: page({ operations: ["listImports"] }),
  "imports.create": action({ operations: ["createImportSource", "inspectImportSource", "createImport"] }),

  // ---- Sync and analytics ----
  sync: page({ operations: ["listSyncPipelines"] }),
  "sync.create": action({ operations: ["getSyncSource", "createSyncPipeline"] }),
  "sync.manage": action({
    operations: ["updateSyncPipeline", "pauseSyncPipeline", "resumeSyncPipeline", "deleteSyncPipeline"],
  }),
  "sync.run": action({ operations: ["startSyncRun", "cancelSyncRun"] }),
  "sync.resync": action({ operations: ["reviewSyncResync", "resyncSyncPipeline"] }),
  // The two modes that need the capture workers installed.
  "sync.triggered": action({ operations: ["createSyncPipeline"], capability: "incremental_triggered" }),
  "sync.continuous": action({ operations: ["createSyncPipeline"], capability: "continuous_sync" }),
  "analytics.versions": page({ operations: ["listAnalyticalVersions"] }),
  "analytics.versions.manage": action({
    operations: ["pinAnalyticalVersion", "releaseAnalyticalPin", "collectAnalyticalVersions"],
  }),
  "analytics.refresh": action({ operations: ["startAnalyticalRefresh"] }),
  "analytics.sessions": page({ operations: ["listAnalyticalSessions", "getAnalyticalCapacity"] }),

  // ---- Notebooks and the catalog ----
  notebooks: page(local("notebooks")),
  "notebooks.environment": page(local("notebook_environment_controls")),
  "notebooks.environment.adopt": action(local("notebook_environment_adoption")),
  "catalog.tables": page(local("catalog_workspace")),
  "catalog.publications": page(local("catalog_workspace")),
  "catalog.datasets": page(local("catalog_workspace")),
} as const satisfies Record<string, Feature>;

export type FeatureId = keyof typeof FEATURES;
