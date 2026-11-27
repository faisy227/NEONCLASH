# NEON CLASH — AI Engine

The game uses **Utility AI**, a traditional, non-generative artificial intelligence technique commonly used in video games.

Unlike a basic decision tree, which follows a series of conditions to reach a decision, Utility AI assigns a score to every possible action and chooses the action with the highest score.

The game uses the **same AI engine for both Human vs AI and AI vs AI**.

## 1. Main AI engine diagram

```mermaid
flowchart TD
 A[Start AI decision cycle] --> B{Time for a new decision?}
 B -- No --> C[Continue current behaviour]
 B -- Yes --> D[Analyze game state: distance, health, stamina, opponent action and cooldowns]
 D --> E[Calculate utility scores]
 E --> F[Adjust scores based on situation]
 F --> G[Penalize unavailable actions]
 G --> H[Apply difficulty-based randomness]
 H --> I[Select highest-scoring action]
 I --> J[Approach / Retreat / Block / Punch / Kick / Special / Idle]
 J --> K[Update game state]
 C --> K
 K --> A
```

This process repeats throughout the match, allowing the AI to respond to changing situations in real time.

## 2. How the AI makes decisions

### Step 1: Analyze the environment

Before making a decision, the AI collects information about itself and its opponent.

| Information       | Purpose                                                |
| ----------------- | ------------------------------------------------------ |
| Distance          | Determines whether the opponent is within attack range |
| Own health        | Determines whether retreating is beneficial            |
| Opponent's health | Helps determine whether a stronger attack is needed    |
| Stamina           | Determines whether the AI has enough energy            |
| Opponent's action | Determines whether to attack or defend                 |
| Cooldowns         | Determines whether an action is available              |
| Difficulty        | Determines reaction speed and randomness               |

### Step 2: Assign utility scores

Each possible action receives a numerical score based on the current situation.

These are the actual scoring rules used in the game's code, before additional adjustments and randomness.

| Action         | Condition                                   | Base score |
| -------------- | ------------------------------------------- | ---------- |
| Approach       | Opponent is more than 120px away            | 75         |
| Retreat        | Stamina is below 25                         | 80         |
| Retreat        | Health is below 25, with sufficient stamina | 42         |
| Block          | Opponent is attacking within 190px          | 95         |
| Punch          | Opponent is within 105px                    | 65         |
| Kick           | Opponent is within 145px                    | 72         |
| Special attack | Opponent is within 190px                    | 82         |
| Idle           | Always available                            | 12         |

### Step 3: Adjust utility scores

The AI then modifies these scores depending on additional circumstances.

```mermaid
flowchart TD
 A[Calculate base scores] --> B{Opponent blocking?}
 B -- Yes --> C[Retreat +25; Punch -40; Kick -40; Special -30]
 B -- No --> D[Keep current scores]
 C --> E{AI health more than 25 points below opponent?}
 D --> E
 E -- Yes --> F[Special +10]
 E -- No --> G[Keep current scores]
 F --> H{Action on cooldown or insufficient stamina?}
 G --> H
 H -- Yes --> I[Set action score to -100]
 H -- No --> J[Keep action available]
 I --> K[Add difficulty-based randomness]
 J --> K
 K --> L[Choose highest score]
```

For example, if the opponent is blocking, attacking becomes less desirable because it would waste stamina and cause less damage.

### Step 4: Choose the best action

The AI compares the final scores and selects the highest-scoring action. The following static example replaces the interactive simulator.

| Input | Value |
| --- | --- |
| Distance | 85 px |
| AI health | 80% |
| Opponent health | 80% |
| AI stamina | 65% |
| Opponent action | Attacking (illustrative assumption) |
| Cooldowns | Ready (illustrative assumption) |

| Action | Utility score |
| --- | ---: |
| Block | 95 |
| Special | 82 |
| Kick | 72 |
| Punch | 65 |
| Idle | 12 |
| Retreat | 10 |
| Approach | 8 |

**Selected action: Block.** Random bonuses are excluded. The original pasted simulator did not preserve its selected controls, so the assumptions above are used to explain the displayed scores.

## 3. Human vs AI

In this mode, the human controls the first fighter while the AI engine controls the second fighter.

```mermaid
flowchart TD
 A[Start Human vs AI match] --> B[Human player]
 A --> C[AI opponent]
 B --> D[Keyboard or button input]
 D --> E[Human selects action]
 C --> F[Observe game state]
 F --> G[Calculate utility scores]
 G --> H[Select highest-scoring action]
 E --> I[Combat engine]
 H --> I
 I --> J[Check attack range and collisions]
 J --> K[Calculate damage and blocking]
 K --> L[Update health, stamina and cooldowns]
 L --> M{Round finished?}
 M -- No --> B
 M -- No --> C
 M -- Yes --> N[Determine winner]
```

### Example scenario

1. The human presses J to punch.
2. The AI detects the incoming attack during its decision cycle.
3. The AI increases its block utility score to 95.
4. If blocking is available and receives the highest final score, the AI blocks.
5. If the block is active when the punch lands, incoming damage is reduced by approximately 80%.
6. The AI evaluates the situation again.

The AI is reacting to the human's behaviour rather than following a predetermined sequence of attacks.

## 4. AI vs AI

In this mode, both fighters are controlled by the same Utility AI algorithm. However, each fighter has its own independent health, stamina, position, cooldowns and decision timer.

```mermaid
flowchart TD
 A[Start AI vs AI match] --> B[Current game state]
 B --> C[Alpha AI engine]
 B --> D[Omega AI engine]
 C --> E[Analyze Omega]
 D --> F[Analyze Alpha]
 E --> G[Calculate Alpha utility scores]
 F --> H[Calculate Omega utility scores]
 G --> I[Select Alpha action]
 H --> J[Select Omega action]
 I --> K[Combat engine]
 J --> K
 K --> L[Resolve movement, attacks and blocks]
 L --> M[Update both fighters]
 M --> N{Round finished?}
 N -- No --> B
 N -- Yes --> O[Determine winner]
```

### Example scenario

| Fighter | Health | Stamina |
| --- | ---: | ---: |
| Alpha | 85 HP | 75% |
| Omega | 20 HP | 15% |

Distance: 100 px. Both initially idle, all cooldowns ready. Randomness excluded.

| Action | Alpha | Omega |
| --- | ---: | ---: |
| Special | 82 | -100 |
| Kick | 72 | 72 |
| Punch | 65 | 65 |
| Retreat | 10 | 80 |

**Preferred actions:** Alpha — Special; Omega — Retreat.

Even though both fighters use the same algorithm, they can make completely different decisions because they are experiencing different situations.

Alpha has enough stamina to perform a special attack, while Omega has low stamina, making retreating more desirable.

Neither fighter requires human input.

## 5. How the difficulty modes work

The difficulty system changes two main things:

- **Decision interval:** How frequently the AI evaluates the game.
- **Randomness:** How much randomness influences the utility scores.

| Difficulty | Decision interval | Maximum random bonus |
| --- | ---: | ---: |
| Easy | 550 ms | 30 points |
| Medium | 240 ms | 12 points |
| Hard | 110 ms | 3 points |

Shorter decision intervals mean faster reactions. Smaller random bonuses mean more consistent decisions.

| Behaviour                      | Easy | Medium   | Hard |
| ------------------------------ | ---- | -------- | ---- |
| Decisions per second (approx.) | 1.8  | 4.2      | 9.1  |
| Reaction speed                 | Slow | Moderate | Fast |
| Randomness                     | High | Moderate | Low  |
| Decision consistency           | Low  | Moderate | High |
| Attack damage                  | Same | Same     | Same |
| Starting health                | 100  | 100      | 100  |

The hard AI isn't given extra health or stronger attacks. Instead, it makes decisions faster and selects high-scoring actions more consistently.

## 6. Where is the AI engine in the JavaScript?

These are the main functions responsible for the intelligent gameplay.

| Function           | Responsibility                                   |
| ------------------ | ------------------------------------------------ |
| `ai(f, o)`         | Main Utility AI decision engine                  |
| `human()`          | Processes human player input                     |
| `action(f, a)`     | Validates and executes an action                 |
| `update(f, o, dt)` | Updates movement, stamina, collisions and damage |
| `frame(t)`         | Runs the real-time game loop                     |
| `endRound()`       | Determines the winner                            |

The following section of the game code determines which mode is running:

```javascript
if (activeMode === 'human')
    human();
else
    ai(p, q);

ai(q, p);
```

**Human vs AI:**

```javascript
human();
ai(q, p);
```

**AI vs AI:**

```javascript
ai(p, q);
ai(q, p);
```

Where:

- `p` represents the first fighter.
- `q` represents the second fighter.
- `f` represents the fighter making a decision.
- `o` represents that fighter's opponent.

The same AI function is reused for both fighters by switching the arguments.

## 7. Why this qualifies as non-generative AI

| AI characteristic              | Implemented? |
| ------------------------------ | ------------ |
| Environmental awareness        | Yes          |
| Autonomous decision-making     | Yes          |
| Evaluation of multiple actions | Yes          |
| Real-time adaptation           | Yes          |
| Intelligent gameplay           | Yes          |
| Machine learning               | No           |
| Model training                 | No           |
| Generative AI engine           | No           |
| Utility-based AI               | Yes          |

The game does not need a dataset, a trained machine learning model or an external AI API. Its intelligence comes from evaluating the game environment and selecting appropriate actions.

## 8. Limitations of the current AI engine

The current implementation has the following limitations.

- The AI does not learn from previous matches.
- Utility scores are manually designed rather than learned.
- The AI reacts to current conditions but does not predict several moves ahead.
- Both AI fighters use the same difficulty setting.
- The live AI decision panel currently displays Omega's decisions only.
- A selected action may not execute if the fighter is still performing another action.
- In AI vs AI mode, Alpha evaluates its decision before Omega within each game frame.

## 9. How to explain your project during your presentation

You could introduce your AI engine like this:

> NEON CLASH is a real-time fighting game that implements Utility AI, a non-generative artificial intelligence technique.
>
> The AI evaluates the current game state, including health, stamina, distance, cooldowns and opponent behaviour. It assigns utility scores to possible actions and selects the action with the highest score.
>
> The game supports Human vs AI and AI vs AI modes, as well as three difficulty levels that modify the AI's reaction speed and decision-making consistency.
>
> Although Generative AI was used to assist with development, the game's intelligence is powered entirely by a traditional Utility AI algorithm.

**Suggested project title:** NEON CLASH: Implementing Utility-Based Artificial Intelligence in Real-Time Fighting Games.
