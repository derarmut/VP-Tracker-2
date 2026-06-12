import {
  DocumentData,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  Timestamp,
  WithFieldValue,
} from "firebase/firestore";

export type PlayerKey = "player1" | "player2";

export type EditableScoreField = "primaryVp" | "mission1Vp" | "mission2Vp";

export type PlayerState = {
  iconId: string;
  primaryVp: number;
  mission1Vp: number;
  mission2Vp: number;
};

export type ScoreboardState = {
  players: Record<PlayerKey, PlayerState>;
  updatedAt: Timestamp | null;
};

export const DEFAULT_SCOREBOARD: ScoreboardState = {
  players: {
    player1: {
      iconId: "skull",
      primaryVp: 0,
      mission1Vp: 0,
      mission2Vp: 0,
    },
    player2: {
      iconId: "spire",
      primaryVp: 0,
      mission1Vp: 0,
      mission2Vp: 0,
    },
  },
  updatedAt: null,
};

const numberOrZero = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;

const playerFromData = (data: DocumentData, key: PlayerKey): PlayerState => {
  const player = data.players?.[key] ?? {};

  return {
    iconId: typeof player.iconId === "string" ? player.iconId : DEFAULT_SCOREBOARD.players[key].iconId,
    primaryVp: numberOrZero(player.primaryVp),
    mission1Vp: numberOrZero(player.mission1Vp),
    mission2Vp: numberOrZero(player.mission2Vp),
  };
};

export const scoreboardConverter: FirestoreDataConverter<ScoreboardState> = {
  toFirestore(scoreboard: WithFieldValue<ScoreboardState>): DocumentData {
    return scoreboard;
  },
  fromFirestore(snapshot: QueryDocumentSnapshot, options: SnapshotOptions): ScoreboardState {
    const data = snapshot.data(options);

    return {
      players: {
        player1: playerFromData(data, "player1"),
        player2: playerFromData(data, "player2"),
      },
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
    };
  },
};

export const getSecondaryVp = (player: PlayerState) => player.mission1Vp + player.mission2Vp;

export const getTotalVp = (player: PlayerState) => player.primaryVp + getSecondaryVp(player);
