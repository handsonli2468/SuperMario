# Software Studio 2026 Spring - Assignment 02: Web Mario

**Name:** 李敬紳

**Student ID:** 112000202

**Game Link (Firebase):** https://mario-112000202.web.app

## 🎮 How to Play (遊戲操作說明)
* **Move Left / Right (左右移動):** `Left / Right Arrow` or `A / D`
* **Jump (跳躍):** `Up Arrow`, `W` or `Space`
*(註：如果有其他按鍵操作請在此補充)*

---

## ✅ Implementation Checklist (完成項目列表)

### 1. Complete Game Process (5%)
| Is Completed (Y/N) | Item | Description |
| :---: | :--- | :--- |
| (Y) | Start menu | 開始畫面 |
| (Y) | Level select | 關卡選擇畫面 |
| (Y) | Game view | 遊戲畫面，包含 game start / game over |
| (Y) | Process Control | 根據遊戲和玩家狀態控制遊戲流程 |

### 2. Basic Rules (50%)
| Is Completed (Y/N) | Category | Item | Description |
| :---: | :--- | :--- | :--- |
| (Y) | **World Map** (10%) | Correct physics properties | 正確的物理屬性，例如重力、正確的物體碰撞等 |
| (Y) | | Camera movement | 背景與相機跟隨玩家移動 |
| (Y) | | Map count | 至少包含 1 個世界地圖 (最後總共有兩張地圖) |
| (Y) | **Level Design** (5%) | Static wall | 場景有靜態牆壁 |
| (Y) | | Question blocks | 場景包含可與玩家互動的問號磚塊 |
| (Y) | **Player** (15%) | Physics properties | 玩家具備正確的物理屬性 |
| (Y) | | Movement control | 玩家可使用鍵盤控制移動與跳躍 |
| (Y) | | Hurt mechanic | 碰到敵人或被攻擊時會受傷/扣生命值 |
| (Y) | | Out of bounds | 玩家掉出地圖外會扣生命值 |
| (Y) | | Reborn | 玩家死亡後可在初始位置重生 |
| (Y) | **Enemies** (15%) | Physics properties | 敵人具備正確的物理屬性 |
| (Y) | | Enemy count | 至少 1 種敵人 (總共有兩種：goomba 和 烏龜) |
| (Y) | | Kill mechanic | 只有踩在敵人頭上才能將其擊殺 |
| (Y) | **Question Blocks** (5%)| Block type | 至少包含 1 種磚塊 (能讓瑪利歐變大的超級蘑菇) (總共有兩種：蘑菇 和 金幣) |
| (Y) | | Interaction | 磚塊能與玩家正確互動 |

### 3. Animations (10%)
| Is Completed (Y/N) | Item | Description |
| :---: | :--- | :--- |
| (Y) | Player animations (5%) | 玩家有走路與跳躍動畫 |
| (Y) | Enemies animations (5%) | 敵人具備動畫 (各得 2%，最多 5%) |

#### Enemies animations 詳細說明
1. Goomba: 有行走動畫和死亡動畫
2. 烏龜: 有行走動畫 和 變成龜殼後彈射的動畫

### 4. Sound Effects (10%)
| Is Completed (Y/N) | Item | Description |
| :---: | :--- | :--- |
| (Y) | BGM (2%) | 至少一首背景音樂 |
| (Y) | Player effects (3%) | 玩家跳躍與死亡音效 |
| (Y) | Additional effects (5%) | 其他額外音效 (各得 1%，最多 5%) |
| (Y) | BGM consistency | 所有音效都不會中斷背景音樂 |

#### Additional Effects 詳細說明
1. 頂到 question block 的音效
2. 吃到蘑菇的音效
3. 頂出金幣的音效
4. 踩到 Enimie 的音效
5. 過關音效
6. 關卡失敗音效

### 5. UI (10%)
| Is Completed (Y/N) | Item | Description |
| :---: | :--- | :--- |
| (Y) | Player life (3%) | 顯示玩家生命數 |
| (Y) | Player score (5%) | 顯示玩家分數 |
| (Y) | Timer (2%) | 顯示計時器 |

### 6. Appearance (10%)
| Is Completed (Y/N) | Item | Description |
| :---: | :--- | :--- |
| (Y) | Appearance score | 已使用開源素材美化遊戲畫面外觀 |

### 7. Git (5%)
| Is Completed (Y/N) | Item | Description |
| :---: | :--- | :--- |
| (Y) | Version control | 使用 Git 進行版本控制 |
| (Y) | Regular commits | 定期 Commit |

---

## 🌟 Bonus Features (最多 10%)

| Is Completed (Y/N) | Category | Item | Description |
| :---: | :--- | :--- | :--- |
| (Y) | **Firebase** (5%) | Deploy | 成功部署至 Firebase page |
| (Y) | | Membership | 會員機制 (Sign up, Login) |
| (Y) | | Progress | 儲存/恢復遊戲進度 (Save/restore progress) |
| (Y) | **Leaderboard** (5%)| Implement Leaderboard | 排行榜機制實作 |

#### 詳細描述
1. 必須登入才會儲存遊戲進度。這裡的遊戲進度指的是關卡進度，當每一個關卡破了之後，才會解鎖下一個關卡。
2. Leaderboard 的察看方式是在關卡選擇的頁面，將鼠標移動到相對應的關卡圖卡上，右邊就會顯示該關卡的排行榜。紀錄方式則是通關後自動記錄

## 相關重要畫面圖片
1. 首頁 <br>
<img src="./picture/start.png" width="400">

2. 登入後的首頁 <br>
<img src="./picture/login.png" width="400">

3. 關卡選擇畫面 <br>
<img src="./picture/gameselect.png" width="400">

