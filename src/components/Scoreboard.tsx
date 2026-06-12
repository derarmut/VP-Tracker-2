"use client";

import { useEffect, useMemo, useState } from "react";
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, firebaseConfigError } from "@/lib/firebase";
import {
  DEFAULT_SCOREBOARD,
  EditableScoreField,
  PlayerKey,
  PlayerState,
  ScoreboardState,
  getSecondaryVp,
  getTotalVp,
  scoreboardConverter,
} from "@/lib/scoreboard";

const ACCESS_PIN = "6669";
const ACCESS_STORAGE_KEY = "vp-tracker-access";
const SCOREBOARD_PATH = "scoreboards/default";

type IconOption = {
  id: string;
  label: string;
  glyph: string;
  detail: string;
};

const ICONS: IconOption[] = [
  { id: "skull", label: "Bone Reliquary", glyph: "skull", detail: "Ash-white relic mark" },
  { id: "spire", label: "Black Spire", glyph: "spire", detail: "Cathedral tower sigil" },
  { id: "eye", label: "Iron Oculus", glyph: "eye", detail: "Watchful battle lens" },
  { id: "blade", label: "Sainted Blade", glyph: "blade", detail: "Broken sword icon" },
  { id: "cog", label: "Void Cog", glyph: "cog", detail: "Industrial halo device" },
  { id: "star", label: "Nocturne Star", glyph: "star", detail: "Distant campaign omen" },
];

const FIELD_LABELS: Record<EditableScoreField, string> = {
  primaryVp: "Primary VP",
  mission1Vp: "Mission 1 VP",
  mission2Vp: "Mission 2 VP",
};

function Sigil({ glyph }: { glyph: string }) {
  return (
    <svg className={`sigil sigil-${glyph}`} viewBox="0 0 120 120" role="img" aria-hidden="true">
      <circle className="sigil-ring" cx="60" cy="60" r="52" />
      <circle className="sigil-glow" cx="60" cy="60" r="36" />
      {glyph === "skull" && (
        <>
          <path d="M38 52c0-19 12-31 22-31s22 12 22 31c0 13-7 23-15 27v14H53V79c-8-4-15-14-15-27Z" />
          <circle cx="51" cy="54" r="7" />
          <circle cx="69" cy="54" r="7" />
          <path d="M57 67h6l4 8H53l4-8Z" />
        </>
      )}
      {glyph === "spire" && (
        <>
          <path d="M60 16 82 96H38L60 16Z" />
          <path d="M50 96V56h20v40M45 42h30M41 74h38" />
        </>
      )}
      {glyph === "eye" && (
        <>
          <path d="M20 60c11-18 25-27 40-27s29 9 40 27c-11 18-25 27-40 27S31 78 20 60Z" />
          <circle cx="60" cy="60" r="17" />
          <circle cx="60" cy="60" r="6" />
        </>
      )}
      {glyph === "blade" && (
        <>
          <path d="M63 15 73 70 60 103 47 70 57 15h6Z" />
          <path d="M38 70h44M47 84h26" />
        </>
      )}
      {glyph === "cog" && (
        <>
          <path d="M60 22v14M60 84v14M22 60h14M84 60h14M33 33l10 10M77 77l10 10M87 33 77 43M43 77 33 87" />
          <circle cx="60" cy="60" r="27" />
          <circle cx="60" cy="60" r="11" />
        </>
      )}
      {glyph === "star" && (
        <>
          <path d="M60 16 69 49l34 11-34 11-9 33-9-33-34-11 34-11 9-33Z" />
          <circle cx="60" cy="60" r="9" />
        </>
      )}
    </svg>
  );
}

function getIcon(iconId: string) {
  return ICONS.find((icon) => icon.id === iconId) ?? ICONS[0];
}

function PinGate({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const submitPin = () => {
    if (pin === ACCESS_PIN) {
      localStorage.setItem(ACCESS_STORAGE_KEY, "granted");
      onUnlock();
      return;
    }

    setError("Incorrect PIN.");
    setPin("");
  };

  return (
    <main className="gate-shell">
      <section className="gate-panel" aria-labelledby="gate-title">
        <div className="gate-mark">
          <Sigil glyph="skull" />
        </div>
        <p className="eyebrow">Shared battle ledger</p>
        <h1 id="gate-title">Victory Point Tracker</h1>
        <div className="pin-row">
          <input
            aria-label="Access PIN"
            autoComplete="off"
            inputMode="numeric"
            maxLength={8}
            onChange={(event) => {
              setError("");
              setPin(event.target.value.replace(/\D/g, ""));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitPin();
            }}
            placeholder="PIN"
            type="password"
            value={pin}
          />
          <button className="primary-action" onClick={submitPin} type="button">
            Enter
          </button>
        </div>
        <p className="gate-error" role="status">
          {error}
        </p>
      </section>
    </main>
  );
}

function ScoreControls({
  field,
  value,
  onChange,
}: {
  field: EditableScoreField;
  value: number;
  onChange: (delta: number) => void;
}) {
  return (
    <section className="score-row" aria-label={FIELD_LABELS[field]}>
      <div>
        <h3>{FIELD_LABELS[field]}</h3>
        <strong>{value}</strong>
      </div>
      <div className="score-buttons">
        <button onClick={() => onChange(1)} type="button">
          +1
        </button>
        <button onClick={() => onChange(5)} type="button">
          +5
        </button>
        <button disabled={value <= 0} onClick={() => onChange(-1)} type="button">
          -1
        </button>
      </div>
    </section>
  );
}

function IconPicker({
  currentIconId,
  onClose,
  onSelect,
}: {
  currentIconId: string;
  onClose: () => void;
  onSelect: (iconId: string) => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal-panel icon-modal" role="dialog" aria-modal="true" aria-labelledby="icon-picker-title">
        <div className="modal-header">
          <h2 id="icon-picker-title">Choose Icon</h2>
          <button className="ghost-action" onClick={onClose} type="button">
            Close
          </button>
        </div>
        <div className="icon-grid">
          {ICONS.map((icon) => (
            <button
              aria-pressed={icon.id === currentIconId}
              className="icon-choice"
              key={icon.id}
              onClick={() => onSelect(icon.id)}
              type="button"
            >
              <Sigil glyph={icon.glyph} />
              <span>{icon.label}</span>
              <small>{icon.detail}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function ResetModal({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal-panel reset-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
        <h2 id="reset-title">Reset All Scores?</h2>
        <p>Both players&apos; Primary VP, Mission 1 VP, and Mission 2 VP will reset to zero. Selected icons will stay unchanged.</p>
        <div className="modal-actions">
          <button className="ghost-action" onClick={onCancel} type="button">
            Cancel
          </button>
          <button className="danger-action" onClick={onConfirm} type="button">
            Reset Scores
          </button>
        </div>
      </section>
    </div>
  );
}

function PlayerPanel({
  player,
  playerKey,
  onIconOpen,
  onScoreChange,
}: {
  player: PlayerState;
  playerKey: PlayerKey;
  onIconOpen: () => void;
  onScoreChange: (field: EditableScoreField, delta: number) => void;
}) {
  const icon = getIcon(player.iconId);
  const secondaryVp = getSecondaryVp(player);
  const totalVp = getTotalVp(player);

  return (
    <article className="player-panel">
      <div className="player-top">
        <button className="player-icon" onClick={onIconOpen} type="button" aria-label={`Change ${playerKey} icon`}>
          <Sigil glyph={icon.glyph} />
          <span>{icon.label}</span>
        </button>
        <div className="total-block">
          <span>Total VP</span>
          <strong>{totalVp}</strong>
        </div>
      </div>

      <div className="score-stack">
        <ScoreControls field="primaryVp" value={player.primaryVp} onChange={(delta) => onScoreChange("primaryVp", delta)} />
        <ScoreControls field="mission1Vp" value={player.mission1Vp} onChange={(delta) => onScoreChange("mission1Vp", delta)} />
        <ScoreControls field="mission2Vp" value={player.mission2Vp} onChange={(delta) => onScoreChange("mission2Vp", delta)} />
      </div>

      <div className="secondary-total">
        <span>Secondary VP</span>
        <strong>{secondaryVp}</strong>
      </div>
    </article>
  );
}

export default function Scoreboard() {
  const [hasAccess, setHasAccess] = useState(false);
  const [readyForAccessCheck, setReadyForAccessCheck] = useState(false);
  const [scoreboard, setScoreboard] = useState<ScoreboardState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [activeIconPicker, setActiveIconPicker] = useState<PlayerKey | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const scoreboardRef = useMemo(() => doc(db, SCOREBOARD_PATH).withConverter(scoreboardConverter), []);

  useEffect(() => {
    setHasAccess(localStorage.getItem(ACCESS_STORAGE_KEY) === "granted");
    setReadyForAccessCheck(true);
  }, []);

  useEffect(() => {
    if (!hasAccess || firebaseConfigError) return;

    const unsubscribe = onSnapshot(
      scoreboardRef,
      async (snapshot) => {
        if (!snapshot.exists()) {
          await setDoc(scoreboardRef, { ...DEFAULT_SCOREBOARD, updatedAt: serverTimestamp() }, { merge: true });
          return;
        }

        setScoreboard(snapshot.data());
        setLoadError("");
      },
      () => {
        setLoadError("Could not connect to scoreboard.");
      },
    );

    return unsubscribe;
  }, [hasAccess, scoreboardRef]);

  const changeScore = async (playerKey: PlayerKey, field: EditableScoreField, delta: number) => {
    if (!scoreboard) return;

    setSaving(true);
    try {
      await runTransaction(db, async (transaction) => {
        const freshSnapshot = await transaction.get(scoreboardRef);
        const freshScoreboard = freshSnapshot.exists() ? freshSnapshot.data() : DEFAULT_SCOREBOARD;
        const currentValue = freshScoreboard.players[playerKey][field] ?? 0;
        const nextValue = Math.max(0, currentValue + delta);

        if (!freshSnapshot.exists()) {
          transaction.set(scoreboardRef, {
            ...DEFAULT_SCOREBOARD,
            players: {
              ...DEFAULT_SCOREBOARD.players,
              [playerKey]: {
                ...DEFAULT_SCOREBOARD.players[playerKey],
                [field]: nextValue,
              },
            },
            updatedAt: serverTimestamp(),
          });
          return;
        }

        transaction.update(scoreboardRef, {
          [`players.${playerKey}.${field}`]: nextValue,
          updatedAt: serverTimestamp(),
        });
      });
    } catch {
      setLoadError("Could not save score change.");
    } finally {
      setSaving(false);
    }
  };

  const changeIcon = async (playerKey: PlayerKey, iconId: string) => {
    setSaving(true);
    try {
      await updateDoc(scoreboardRef, {
        [`players.${playerKey}.iconId`]: iconId,
        updatedAt: serverTimestamp(),
      });
      setActiveIconPicker(null);
    } catch {
      setLoadError("Could not save icon change.");
    } finally {
      setSaving(false);
    }
  };

  const resetScores = async () => {
    setSaving(true);
    try {
      await updateDoc(scoreboardRef, {
        "players.player1.primaryVp": 0,
        "players.player1.mission1Vp": 0,
        "players.player1.mission2Vp": 0,
        "players.player2.primaryVp": 0,
        "players.player2.mission1Vp": 0,
        "players.player2.mission2Vp": 0,
        updatedAt: serverTimestamp(),
      });
      setResetOpen(false);
    } catch {
      setLoadError("Could not reset scores.");
    } finally {
      setSaving(false);
    }
  };

  if (!readyForAccessCheck) {
    return <main className="status-screen">Loading scoreboard...</main>;
  }

  if (!hasAccess) {
    return <PinGate onUnlock={() => setHasAccess(true)} />;
  }

  if (firebaseConfigError) {
    return (
      <main className="status-screen">
        <h1>Firebase Setup Needed</h1>
        <p>{firebaseConfigError}</p>
      </main>
    );
  }

  if (!scoreboard && !loadError) {
    return <main className="status-screen">Loading scoreboard...</main>;
  }

  return (
    <main className="scoreboard-shell">
      <header className="scoreboard-header">
        <div>
          <p className="eyebrow">Warhammer 40K</p>
          <h1>Victory Point Tracker</h1>
        </div>
        <div className="header-actions">
          <span className={saving ? "save-state saving" : "save-state"}>{saving ? "Saving..." : "Synced"}</span>
          <button className="reset-button" onClick={() => setResetOpen(true)} type="button">
            Reset
          </button>
        </div>
      </header>

      {loadError && <p className="error-banner">{loadError}</p>}

      {scoreboard && (
        <section className="players-grid" aria-label="Victory point scoreboard">
          {(Object.keys(scoreboard.players) as PlayerKey[]).map((playerKey) => (
            <PlayerPanel
              key={playerKey}
              player={scoreboard.players[playerKey]}
              playerKey={playerKey}
              onIconOpen={() => setActiveIconPicker(playerKey)}
              onScoreChange={(field, delta) => changeScore(playerKey, field, delta)}
            />
          ))}
        </section>
      )}

      {activeIconPicker && scoreboard && (
        <IconPicker
          currentIconId={scoreboard.players[activeIconPicker].iconId}
          onClose={() => setActiveIconPicker(null)}
          onSelect={(iconId) => changeIcon(activeIconPicker, iconId)}
        />
      )}

      {resetOpen && <ResetModal onCancel={() => setResetOpen(false)} onConfirm={resetScores} />}
    </main>
  );
}
