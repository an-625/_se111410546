# 第 5 章　ReAct 迴圈：思考、行動、觀察

> **本章重點：** 一個 `while` 迴圈，讓模型能反覆「思考 → 行動 → 觀察」，直到任務完成。這就是 ReAct 模式，也是 Agent 從「單步工具」躍升為「多步任務執行者」的關鍵。

---

## 5.1 問題：它只會動一下手就停

**你：** 我讓它查台北天氣，它查了。但我要它「比較台北和東京下週哪個更適合旅遊」，它查完台北就停了，完全不知道要接著查東京。

**我：** 因為你只讓它「呼叫一次工具」。模型的世界裡沒有「然後呢」。要讓它連續行動，你得在外面包一個**迴圈**。

---

## 5.2 ReAct 是什麼

**ReAct = Reason（推理）+ Act（行動）**。它讓模型在每一步都做三件事：

```
Thought（思考）：我現在該做什麼？
Action（行動）：呼叫某個工具，或給出最終答案
Observation（觀察）：工具回傳了什麼？
```

然後**重複**這個循環，直到任務完成。整個過程像這樣：

```
Thought:  使用者要比較台北和東京，我需要先查兩地天氣。
Action:   get_weather("台北")
Observation: 台北下週多雨，22–26°C
Thought:  台北查到了，接著查東京。
Action:   get_weather("東京")
Observation: 東京下週晴朗，18–24°C
Thought:  兩邊都查到了，可以比較了。
Action:   Final Answer: 東京下週晴朗、台北多雨，東京更適合旅遊。
```

**重點：** 每一步的 `Observation` 都會被塞回上下文，模型根據「最新觀察」決定下一步。這就是它能「隨機應變」的原因。

---

## 5.3 核心：Agent 主迴圈

把第 4 章的單次工具呼叫，包進一個 `for` / `while` 迴圈：

```python
def agent(user_input: str, max_steps: int = 10) -> str:
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user",   "content": user_input},
    ]

    for step in range(max_steps):                  # ← 迴圈，這就是 ReAct
        response = llm(messages, tools=TOOLS)

        # 情況一：模型給出最終答案 → 結束
        if response.is_final:
            return response.content

        # 情況二：模型要求用工具 → 執行、觀察、繼續
        if response.tool_call:
            name, args = response.tool_call.name, response.tool_call.args
            try:
                observation = TOOL_IMPL[name](**args)
            except Exception as e:
                observation = f"工具失敗：{e}"

            messages.append(response.as_message())          # 記下它的想法
            messages.append({"role": "tool", "content": observation})  # 記下觀察
            continue                                        # 回到迴圈開頭

    # 情況三：達到步數上限 → 強制停止
    return "已達最大步數，任務未完成。"
```

**三個出口，缺一不可：**

1. **正常完成**：模型給出最終答案。
2. **持續行動**：模型要求用工具，執行後繼續。
3. **強制停止**：達到 `max_steps`，避免無限迴圈（非常重要，見第 9 章）。

---

## 5.4 為什麼需要「上限」

如果沒有 `max_steps`，會發生什麼？

模型可能陷入**無限迴圈**：查了天氣 → 覺得不夠 → 再查一次 → 再查一次……永遠不停。這會燒光你的 API 額度，甚至拖垮系統。

```
沒有上限的 Agent = 一個可能永遠停不下來的程式
```

所以主迴圈**一定**要有：
- 步數上限（`max_steps`）
- token 預算上限
- 時間上限
- 重複動作偵測（同一個工具、同樣參數連續呼叫 → 強制介入）

---

## 5.5 ReAct 的關鍵：觀察要「有意義」

ReAct 能運作的關鍵，在於 `Observation` 的品質。如果工具回傳的東西模型看不懂，整個迴圈就會空轉。

**壞的觀察：**

```
Observation: {"status":200,"data":{"temp":28,"humidity":75,"ts":1699999999}}
```

**好的觀察：**

```
Observation: 台北目前 28°C，濕度 75%，晴時多雲。
```

**原則：** 工具回傳的內容，要為「模型」而設計，不是為「程式」而設計。把原始資料整理成人類（也就是模型）能直接理解的摘要。

---

## 5.6 ReAct vs. 單純工具呼叫

| | 單次工具呼叫（第 4 章） | ReAct 迴圈（本章） |
|--|------------------------|-------------------|
| 工具呼叫次數 | 一次 | 多次，直到完成 |
| 能否多步任務 | ❌ | ✅ |
| 能否根據結果調整 | ❌ | ✅ |
| 風險 | 低 | 可能無限迴圈，需上限 |
| 適用 | 簡單問答 | 複雜、多步任務 |

**一句話：** ReAct 就是「會用工具」加上「會反覆用工具」。

---

## 5.7 一個更真實的例子

任務：「幫我找出這個 repo 裡所有的 TODO，並整理成清單。」

```
Thought:  我需要先列出專案裡的檔案。
Action:   list_files(".")
Observation: ["src/app.py", "src/utils.py", "README.md"]

Thought:  逐一搜尋 TODO。
Action:   grep("TODO", "src/app.py")
Observation: app.py:42: # TODO: 處理錯誤

Thought:  繼續搜尋下一個檔案。
Action:   grep("TODO", "src/utils.py")
Observation: utils.py:17: # TODO: 補測試

Thought:  都搜完了，整理結果。
Action:   Final Answer:
          1. src/app.py:42 — 處理錯誤
          2. src/utils.py:17 — 補測試
```

這就是一個能真正「把事情做完」的 Agent 的雛形。

---

## 5.8 動手做

1. 實作 5.3 的 `agent()`，給它兩個工具（`get_weather`、`get_time`），下一個需要「兩步」才能完成的任務，觀察它連續呼叫。
2. 把 `max_steps` 設成 1，觀察它為什麼會失敗（任務還沒做完就被切斷）。
3. 故意讓某個工具一直回傳「失敗」，觀察模型會不會陷入重試迴圈，以及 `max_steps` 如何救你一命。

---

## 5.9 想一想

1. 為什麼 `Observation` 要「為模型而設計」，而不是直接丟原始 JSON？
2. 如果沒有 `max_steps`，除了燒錢，還可能造成什麼系統性問題？
3. ReAct 迴圈能處理「多步任務」，但對於「需要事先規劃」的複雜任務，它還缺什麼？（提示：下一章）

---

**下一章：** ReAct 是「走一步算一步」。但複雜任務如果沒有事先規劃，很容易迷路。下一章我們要讓它「先想好再做」，並在事後自我檢查。

→ [第 6 章　規劃與反思：先想好再做](06-第六章-規劃與反思.md)
