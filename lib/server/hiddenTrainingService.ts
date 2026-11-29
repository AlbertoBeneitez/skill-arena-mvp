import { secureDatabaseUrl } from "./databaseUrl";
import { getLocalHiddenGames } from "./demo/localHiddenGames";
import { PersistedHiddenTraining } from "./persistedHiddenTraining";
import { getProductionPostgresPool } from "./postgresPool";
import { CommandAuthorityError } from "./commandAttemptRepository";
/** Explicit opt-in; never create memory persistence on Vercel. */
export function persistedHiddenTrainingConfigured() {
  if (
    process.env.ALLOW_PERSISTED_HIDDEN_TRAINING !== "1" ||
    !process.env.DATABASE_URL
  )
    return false;
  return secureDatabaseUrl(process.env.DATABASE_URL);
}
export function getHiddenTrainingService() {
  if (process.env.ALLOW_PERSISTED_HIDDEN_TRAINING === "1") {
    if (!persistedHiddenTrainingConfigured())
      throw new CommandAuthorityError("UNAVAILABLE");
    return new PersistedHiddenTraining(getProductionPostgresPool());
  }
  return getLocalHiddenGames();
}
