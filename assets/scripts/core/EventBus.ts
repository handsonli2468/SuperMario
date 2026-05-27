export enum GameEvent {
    ScoreChanged = "score-changed",
    LifeChanged = "life-changed",
    TimerChanged = "timer-changed",
    GameStateChanged = "game-state-changed",
    PlayerDied = "player-died",
    PlayerRespawned = "player-respawned",
    PlayerPowerUpStarted = "player-power-up-started",
    PlayerPoweredUp = "player-powered-up",
    PlayerPowerUpFinished = "player-power-up-finished",
    EnemyKilled = "enemy-killed",
    LevelClear = "level-clear",
}

export default class EventBus {
    private static target: cc.EventTarget = new cc.EventTarget();

    public static on(eventName: GameEvent | string, callback: Function, target?: any): void {
        EventBus.target.on(eventName, callback, target);
    }

    public static off(eventName: GameEvent | string, callback?: Function, target?: any): void {
        EventBus.target.off(eventName, callback, target);
    }

    public static emit(eventName: GameEvent | string, arg1?: any, arg2?: any, arg3?: any, arg4?: any, arg5?: any): void {
        EventBus.target.emit(eventName, arg1, arg2, arg3, arg4, arg5);
    }

    public static clear(): void {
        EventBus.target = new cc.EventTarget();
    }
}
