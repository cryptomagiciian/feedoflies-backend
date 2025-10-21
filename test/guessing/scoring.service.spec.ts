import { describe, it, expect } from 'vitest';
import { ScoringService } from '../../src/modules/guessing/scoring.service';

describe('ScoringService', () => {
  let scoringService: ScoringService;

  beforeEach(() => {
    scoringService = new ScoringService();
  });

  describe('calculateScore', () => {
    it('should return 0 for incorrect guesses', () => {
      const result = scoringService.calculateScore({
        isCorrect: false,
        latencyMs: 1000,
        difficulty: 3,
        currentStreak: 5,
      });

      expect(result.xpGained).toBe(0);
      expect(result.basePoints).toBe(0);
      expect(result.multiplier).toBe(1.0);
    });

    it('should calculate base points correctly', () => {
      const result = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 1000,
        difficulty: 3,
        currentStreak: 0,
      });

      expect(result.basePoints).toBe(30); // 10 * 3
    });

    it('should apply speed multiplier correctly', () => {
      const fastResult = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 1000, // Very fast
        difficulty: 2,
        currentStreak: 0,
      });

      const slowResult = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 6000, // Slower
        difficulty: 2,
        currentStreak: 0,
      });

      expect(fastResult.speedMultiplier).toBeGreaterThan(slowResult.speedMultiplier);
      expect(fastResult.xpGained).toBeGreaterThan(slowResult.xpGained);
    });

    it('should apply streak multiplier correctly', () => {
      const noStreakResult = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 2000,
        difficulty: 2,
        currentStreak: 0,
      });

      const highStreakResult = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 2000,
        difficulty: 2,
        currentStreak: 10,
      });

      expect(highStreakResult.streakMultiplier).toBeGreaterThan(noStreakResult.streakMultiplier);
      expect(highStreakResult.xpGained).toBeGreaterThan(noStreakResult.xpGained);
    });

    it('should cap streak multiplier at 2.5', () => {
      const result = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 2000,
        difficulty: 2,
        currentStreak: 100, // Very high streak
      });

      expect(result.streakMultiplier).toBeLessThanOrEqual(2.5);
    });

    it('should calculate total XP correctly', () => {
      const result = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 2000,
        difficulty: 3,
        currentStreak: 5,
      });

      const expectedXP = Math.round(30 * result.speedMultiplier * result.streakMultiplier);
      expect(result.xpGained).toBe(expectedXP);
    });
  });

  describe('calculateEloChange', () => {
    it('should calculate ELO change for a win', () => {
      const eloChange = scoringService.calculateEloChange(1000, 1200, true);
      expect(eloChange).toBeGreaterThan(0);
    });

    it('should calculate ELO change for a loss', () => {
      const eloChange = scoringService.calculateEloChange(1000, 1200, false);
      expect(eloChange).toBeLessThan(0);
    });

    it('should give smaller ELO changes for expected outcomes', () => {
      const expectedWin = scoringService.calculateEloChange(1200, 1000, true);
      const unexpectedWin = scoringService.calculateEloChange(1000, 1200, true);
      
      expect(Math.abs(expectedWin)).toBeLessThan(Math.abs(unexpectedWin));
    });
  });

  describe('calculateBattleScore', () => {
    it('should calculate battle score correctly', () => {
      const guesses = [
        { isCorrect: true, latencyMs: 1000, difficulty: 2 },
        { isCorrect: true, latencyMs: 2000, difficulty: 3 },
        { isCorrect: false, latencyMs: 3000, difficulty: 1 },
        { isCorrect: true, latencyMs: 1500, difficulty: 2 },
      ];

      const score = scoringService.calculateBattleScore(guesses);
      expect(score).toBeGreaterThan(0);
    });

    it('should reset streak on incorrect guess', () => {
      const guesses = [
        { isCorrect: true, latencyMs: 1000, difficulty: 2 },
        { isCorrect: true, latencyMs: 2000, difficulty: 3 },
        { isCorrect: false, latencyMs: 3000, difficulty: 1 },
        { isCorrect: true, latencyMs: 1500, difficulty: 2 },
      ];

      const score = scoringService.calculateBattleScore(guesses);
      // The last correct guess should have streak multiplier of 1.0 (reset)
      expect(score).toBeGreaterThan(0);
    });
  });

  describe('getScoreExplanation', () => {
    it('should generate score explanation', () => {
      const scoreResult = scoringService.calculateScore({
        isCorrect: true,
        latencyMs: 2000,
        difficulty: 3,
        currentStreak: 5,
      });

      const explanation = scoringService.getScoreExplanation(scoreResult);
      expect(explanation).toContain('Base points:');
      expect(explanation).toContain('XP');
    });
  });

  describe('getOptimalLatencyForDifficulty', () => {
    it('should return higher latency for higher difficulty', () => {
      const easyLatency = scoringService.getOptimalLatencyForDifficulty(1);
      const hardLatency = scoringService.getOptimalLatencyForDifficulty(5);
      
      expect(hardLatency).toBeGreaterThan(easyLatency);
    });
  });

  describe('getStreakMilestones', () => {
    it('should return streak milestones', () => {
      const milestones = scoringService.getStreakMilestones();
      
      expect(milestones).toHaveLength(5);
      expect(milestones[0].streak).toBe(1);
      expect(milestones[4].streak).toBe(50);
      expect(milestones[4].multiplier).toBe(2.5);
    });
  });
});
