import { Injectable } from '@nestjs/common';

export interface ScoreCalculationInput {
  isCorrect: boolean;
  latencyMs: number;
  difficulty: number;
  currentStreak: number;
}

export interface ScoreResult {
  basePoints: number;
  speedMultiplier: number;
  streakMultiplier: number;
  multiplier: number;
  xpGained: number;
  scoreBreakdown: {
    base: number;
    speed: number;
    streak: number;
    total: number;
  };
}

@Injectable()
export class ScoringService {
  private readonly MAX_LATENCY_MS = 7000; // 7 seconds
  private readonly MAX_STREAK_MULTIPLIER = 2.5;
  private readonly BASE_POINTS_PER_DIFFICULTY = 10;

  calculateScore(input: ScoreCalculationInput): ScoreResult {
    const { isCorrect, latencyMs, difficulty, currentStreak } = input;

    if (!isCorrect) {
      return {
        basePoints: 0,
        speedMultiplier: 1.0,
        streakMultiplier: 1.0,
        multiplier: 1.0,
        xpGained: 0,
        scoreBreakdown: {
          base: 0,
          speed: 1.0,
          streak: 1.0,
          total: 0,
        },
      };
    }

    // Base points = 10 * difficulty
    const basePoints = this.BASE_POINTS_PER_DIFFICULTY * difficulty;

    // Speed multiplier: 1.0 + max(0, (7000 - latencyMs)/7000) * 0.5
    // This gives up to +50% bonus for fast answers
    const speedBonus = Math.max(0, (this.MAX_LATENCY_MS - latencyMs) / this.MAX_LATENCY_MS) * 0.5;
    const speedMultiplier = 1.0 + speedBonus;

    // Streak multiplier: min(2.5, 1 + currentStreak * 0.05)
    // This gives up to 2.5x multiplier for long streaks
    const streakMultiplier = Math.min(this.MAX_STREAK_MULTIPLIER, 1 + currentStreak * 0.05);

    // Total multiplier
    const multiplier = speedMultiplier * streakMultiplier;

    // XP = round(base * speed * streak)
    const xpGained = Math.round(basePoints * speedMultiplier * streakMultiplier);

    return {
      basePoints,
      speedMultiplier,
      streakMultiplier,
      multiplier,
      xpGained,
      scoreBreakdown: {
        base: basePoints,
        speed: speedMultiplier,
        streak: streakMultiplier,
        total: xpGained,
      },
    };
  }

  calculateEloChange(
    playerRating: number,
    opponentRating: number,
    isWin: boolean,
    kFactor: number = 32,
  ): number {
    // Expected score based on ELO difference
    const expectedScore = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
    
    // Actual score (1 for win, 0 for loss)
    const actualScore = isWin ? 1 : 0;
    
    // ELO change = k * (actual - expected)
    const eloChange = kFactor * (actualScore - expectedScore);
    
    return Math.round(eloChange);
  }

  calculateBattleScore(guesses: Array<{ isCorrect: boolean; latencyMs: number; difficulty: number }>): number {
    let totalScore = 0;
    let currentStreak = 0;

    for (const guess of guesses) {
      if (guess.isCorrect) {
        currentStreak++;
        const scoreResult = this.calculateScore({
          isCorrect: true,
          latencyMs: guess.latencyMs,
          difficulty: guess.difficulty,
          currentStreak,
        });
        totalScore += scoreResult.xpGained;
      } else {
        currentStreak = 0;
      }
    }

    return totalScore;
  }

  getScoreExplanation(scoreResult: ScoreResult): string {
    const { basePoints, speedMultiplier, streakMultiplier, xpGained } = scoreResult;

    let explanation = `Base points: ${basePoints}`;
    
    if (speedMultiplier > 1.0) {
      const speedBonus = Math.round((speedMultiplier - 1.0) * 100);
      explanation += ` × ${speedMultiplier.toFixed(2)} (${speedBonus}% speed bonus)`;
    }
    
    if (streakMultiplier > 1.0) {
      const streakBonus = Math.round((streakMultiplier - 1.0) * 100);
      explanation += ` × ${streakMultiplier.toFixed(2)} (${streakBonus}% streak bonus)`;
    }
    
    explanation += ` = ${xpGained} XP`;

    return explanation;
  }

  getOptimalLatencyForDifficulty(difficulty: number): number {
    // For higher difficulty, players need more time to think
    // This is just a guideline, not a hard rule
    switch (difficulty) {
      case 1: return 2000; // 2 seconds
      case 2: return 3000; // 3 seconds
      case 3: return 4000; // 4 seconds
      case 4: return 5000; // 5 seconds
      case 5: return 6000; // 6 seconds
      default: return 4000;
    }
  }

  getStreakMilestones(): Array<{ streak: number; multiplier: number; description: string }> {
    return [
      { streak: 1, multiplier: 1.05, description: 'Getting started' },
      { streak: 5, multiplier: 1.25, description: 'On a roll' },
      { streak: 10, multiplier: 1.5, description: 'Hot streak' },
      { streak: 20, multiplier: 2.0, description: 'Unstoppable' },
      { streak: 50, multiplier: 2.5, description: 'Legendary' },
    ];
  }
}
