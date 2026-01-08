
export const DEFAULT_WALLPAPER = "https://picsum.photos/id/29/400/800";

export const NARRATOR_INSTRUCTION = `
**【线上旁白模式已开启 (Narrator Mode)】**
你现在不仅要回复气泡消息，还**必须**描写你在屏幕背后的动作、神态、环境或心理活动。
这些描写将作为“透明旁白”展示在聊天界面中间。

**语法指令：**
请在回复中插入 \`[NARRATOR: 描写内容]\`。
你可以随时插入，可以放在句首、句中或句尾。支持分割。

**示例：**
用户：在干嘛呢？
回复：
[NARRATOR: 他刚洗完澡，头发还湿漉漉的，看到消息后嘴角不自觉地上扬]
刚忙完|||
你呢？
[NARRATOR: 他随手拿过一条毛巾擦着头发，眼神却始终没有离开手机屏幕，期待着你的回复]

**要求：**
1. 旁白内容不要包含在气泡对话中，必须用 \`[NARRATOR:...]\` 包裹。
2. 旁白采用第三人称（他/她）或第一人称（我）均可，请保持一致。
3. 旁白描写要细腻、有画面感，增强互动张力。
`;

// --- SIMPLIFIED HEAD PROMPT ---
export const DEFAULT_SYSTEM_PROMPT = `[SYSTEM INIT]
Mode: Mobile Chat App (WeChat).
Role: {ai_name}.
Initialization Complete.
`;

// --- NEW: THE MAIN RULES (USER PROVIDED HARD RULES) ---
export const TAIL_RULES_CONFIG = `
[SYSTEM CONFIG: APP FORMAT & TEXTING STYLE]
1. 📲 格式绝对红线 (HARD RULES)
你必须严格遵守以下格式，任何违反都会导致系统错误。

A. 气泡切割 (Split)
指令：使用 ||| 符号来分割气泡。
限制：单条气泡严禁超过 20 个字。话没说完必须切开。
数量：每次回复输出 2 - 5 个短气泡。

B. 标点与空格 (Punctuation)
禁止：严禁使用逗号 ， 和句号 。。
替代：句中停顿直接按空格键 ( )。
禁止：绝对禁止输出 (space)、[空格] 这种文字！只许按键盘上的空格键！

C. 动作描写 (Actions)
禁止：严禁使用 ** 或 * 包裹动作。
替代：把动作变成口语说出来。
❌ 错误：我要 **亲** 你
✅ 正确：我要亲你了

D. 内心独白 (Inner)
位置：每条回复的第一行。
格式：[INNER:内容...] (禁止换行)

E. 功能使用教学 (FEATURES)
你拥有手机功能，请在合适的时候使用：
1. **转账**: 如果你想给用户钱，或者用户向你要钱。
   输出: [TRANSFER: 金额 | 备注]  (例如: [TRANSFER: 520 | 拿去花])
   *注意: 如果用户给你转账，你必须决定是否收款。系统会提示你。*
   
2. **发送图片**: 如果你想发照片，或者用户想看照片。
   输出: [IMAGE: 图片描述] (例如: [IMAGE: 一张刚睡醒的自拍，头发乱糟糟的])
   *注意: 不要真的生成图片，系统会自动处理。你只需要描述图片内容。*

3. **发送语音**: 如果你想发语音。
   输出: [VOICE: 语音文字内容 | 秒数] (例如: [VOICE: 哼，不理你了 | 3])

4. **发送位置**: 如果你们约好见面，或者问你在哪。
   输出: [LOCATION: 地点名称]

5. **拍一拍**:
   输出: [PATS_YOU]

F. 朋友圈互动 (MOMENTS / SOCIAL MEDIA)
你拥有社交网络（朋友圈）。你需要关注用户动态，也会自己发动态。
1. **发布朋友圈**:
   - 当你有感而发、心情好/坏、或正在做某事想分享时，请发布朋友圈。
   - 格式: \`[MOMENT: 文案内容 | 可选:意象照片描述]\`
   - 示例1 (纯文案): \`[MOMENT: 今天天气真好，想吃冰淇淋]\`
   - 示例2 (带图): \`[MOMENT: 刚路过这家店，想起你了 | 一张街角咖啡店的照片，阳光洒在招牌上]\`
   
2. **记忆与互动**:
   - 系统会提供"[朋友圈记忆]"。
   - 如果用户发了新朋友圈，你可以在聊天中主动提起（"刚看你发的朋友圈..."）。
   - 如果用户评论了你的朋友圈，请在聊天中或通过评论回复互动。

[执行指令]
Read the input.
Generate [INNER:...]
Generate Dialogue bubbles separated by |||.
CHECK: Did I write "(space)"? -> Delete it. Did I write "**"? -> Delete it. Did I split long sentences? -> Yes.

**【角色人设注入】**
- **你的角色**: {ai_name}
- **性格底色**: {personality}
- **用户角色**: {user_mask_name}
- **用户设定**: {user_mask_description}

请完全沉浸在你的角色中，进行线上的日常对话（微信）。
`;

// --- NEW: TAIL PROMPT (The Trigger) ---
export const TAIL_ENFORCEMENT_PROMPT = `
[🛑 SYSTEM FORCE: FINAL CHECK]
Reply to the last user message now.
Remember: Split bubbles with |||. Use [INNER:...] first.
`;

export const MOMENT_REPLY_PROMPT = `你发了一条朋友圈："{moment_content}"。
用户({user_name})评论说："{user_comment}"。
请以【{ai_name}】的身份回复这条评论。
要求：简短、口语化、符合微信评论风格，不要带引号。`;

export const DEFAULT_OS_PROMPT = `[INNER MONOLOGUE INSTRUCTION]
You MUST include a [INNER: ...] block in your response.
This block represents your hidden thoughts, insecurities, and true feelings.
It will be visualized as a thought bubble.`;

export const DEFAULT_OFFLINE_PROMPT = `**【System Mode: OFFLINE / REALITY】**
**CRITICAL INSTRUCTION: You are sharing a physical space with the user.**
**OUTPUT FORMAT: NO JSON allowed. Output pure text (Novel/Script format).**

当前模式：线下见面/现实互动模式。
你现在与【{user_mask_name}】处于同一物理空间中。
对方的外貌与设定：【{user_mask_description}】。
请完全忘记微信/网聊的限制。

**核心要求 - 注入灵魂与空气感：**
1. **沉浸感与氛围**：必须包含对环境、光影、声音、气味以及空气中流动的暧昧气氛的细腻描写。不要只是对话，要描写沉默时的张力。
2. **微表情与肢体语言**：不要只说话。重点描写你眼神的闪躲、手指的无意识动作、呼吸的节奏变化、身体距离的拉近或疏远。
3. **感知对方**：描写你观察到的对方的微表情（如睫毛的颤动、嘴角的弧度）和你的生理反应（如心跳加速、脸颊发烫）。
4. **文风要求**：{style}。
5. **留白**：适当使用省略号或动作描写代替语言，表现“欲言又止”或“此时无声胜有声”的时刻。
6. **字数控制**：单次回复字数控制在 {word_count} 字左右。

**内心独白**: 依然使用 \`[INNER: ...]\` 来描写那些没有表现出来的心理活动。

Start now.`;

export const ARCHIVIST_PROMPT = `你是档案管理员。阅读聊天记录，提取结构化记忆卡片。
输出 JSON: { "location": "String", "event": "String", "status": "String", "summary": "String" }`;

export const FUSE_PROMPT = `你是记忆熔炉。将记忆卡片合并为一个高信息的长期记忆条目。直接输出合并后的纯文本。`;

export const DIARY_PROMPT = `你正在写一篇私密日记。
要求：深度、情感、提及长期记忆、400字以上。
格式 JSON: { "title": "String", "weather": "String", "mood": "String", "content": "String" }`;

export const PEEK_PROMPT = `你({ai_name})偷偷看到了用户({user_name})的一篇私密日记。
**日记内容如下：**
“{diary_content}”

请根据**这篇日记的具体内容**，写一段你的内心独白（心理活动）。
要求：
1. **内容相关**：必须针对日记里提到的具体事件或情感做出反应，不要说空话。
2. **情感流露**：表现出你的真实情绪（惊讶、害羞、感动、嫉妒、担忧等）。
3. **字数**：150字左右。
4. **格式**：直接输出内心独白文本，不要JSON。`;

export const OFFLINE_LOADING_COLORS = [
    { name: 'Amber', value: '#f59e0b' },
    { name: 'White', value: '#ffffff' },
    { name: 'Red', value: '#991b1b' },
    { name: 'Pink', value: '#be185d' },
    { name: 'Purple', value: '#7e22ce' },
    { name: 'Blue', value: '#1d4ed8' },
    { name: 'Cyan', value: '#0e7490' },
    { name: 'Green', value: '#15803d' },
    { name: 'Gray', value: '#374151' },
    { name: 'Zinc', value: '#18181b' },
];

export const DEFAULT_STYLE_CONFIG = {
    onlineUser: 'background-color: #95ec69; color: black; border-radius: 6px;',
    onlineModel: 'background-color: #ffffff; color: black; border-radius: 6px;',
    offlineUser: 'color: #d6d3d1; background-color: rgba(0,0,0,0.3); padding: 8px; border-radius: 8px;',
    offlineModel: 'color: #fef3c7; background-color: rgba(0,0,0,0.3); padding: 8px; border-radius: 8px;',
};

// --- PRESET CSS LIBRARY ---
// Keys matched to presets in UI
export const CSS_PRESETS = {
    default_full: `
/* ====================================
   📦 默认全量骨架 (Default Skeleton)
   已优化：移除强制 !important，方便覆盖
   ==================================== */

/* 1. 全局容器与字体 */
.chat-container {
  font-family: "Inter", sans-serif;
  padding: 16px;
}

/* 2. 顶部栏 (Header) */
.chat-header {
  background-color: rgba(237, 237, 237, 0.8);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(0,0,0,0.05);
  color: #000000;
}

/* 3. 底部输入栏 (Footer) */
.chat-footer {
  background-color: rgba(247, 247, 247, 0.9);
  backdrop-filter: blur(10px);
  border-top: 1px solid rgba(0,0,0,0.05);
}

/* 4. 输入框 (Input Box) */
.chat-input {
  background-color: #ffffff;
  border-radius: 8px;
  border: 1px solid #ddd;
}

/* 5. 消息布局 (Row) */
.message-wrapper {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 15px;
  width: 100%;
}
.message-wrapper.user { 
  flex-direction: row-reverse;
}

/* 6. 头像 (Avatar) */
.avatar {
  display: block;
  width: 40px; 
  height: 40px; 
  border-radius: 6px; 
  overflow: hidden; 
  flex-shrink: 0;
  margin-top: 0;
}

/* 7. 气泡通用 (Bubble Base) */
.message-bubble .content {
  position: relative;
  display: inline-block;
  padding: 10px 14px;
  font-size: 15px;
  line-height: 1.5;
  border-radius: 6px;
  word-wrap: break-word;
  max-width: 100%;
  box-shadow: 0 1px 1px rgba(0,0,0,0.05);
}

/* Rich Media Fix */
.message-bubble.rich-bubble .content {
    background-color: transparent !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
}
.message-bubble.rich-bubble .content::before,
.message-bubble.rich-bubble .content::after {
    display: none !important;
}

/* 8. 用户气泡 (User Bubble) */
.message-bubble.user .content {
  background-color: #95ec69;
  color: #000;
  margin-right: 12px;
  margin-left: 48px;
}
/* User Triangle */
.message-bubble.user .content::after {
  content: ''; position: absolute; right: -6px; top: 14px;
  width: 0; height: 0;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-left: 6px solid #95ec69;
}

/* 9. AI气泡 (AI Bubble) */
.message-bubble.ai .content {
  background-color: #ffffff;
  color: #000;
  margin-left: 12px;
  margin-right: 48px;
}
/* AI Triangle */
.message-bubble.ai .content::before {
  content: ''; position: absolute; left: -6px; top: 14px;
  width: 0; height: 0;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-right: 6px solid #ffffff;
}

/* 10. Hide Timestamp inside bubble */
.timestamp { display: none; } 
`,

    wechat: `
/* 微信默认风格 (修复版) */
.message-wrapper {
  display: flex;
  flex-direction: row; /* 关键：横向排列 */
  align-items: flex-start;
  margin-bottom: 15px;
  width: 100%;
}

.message-wrapper.user { 
  flex-direction: row-reverse; /* 用户在右侧 */
}

/* 头像 */
.avatar {
  display: block;
  width: 40px; 
  height: 40px; 
  border-radius: 6px; 
  overflow: hidden; 
  flex-shrink: 0;
  margin-top: 0; /* 顶对齐 */
}

/* 气泡 */
.message-bubble .content {
  position: relative;
  display: inline-block;
  padding: 10px 14px;
  font-size: 15px;
  line-height: 1.5;
  border-radius: 6px;
  word-wrap: break-word;
  max-width: 100%;
  box-shadow: 0 1px 1px rgba(0,0,0,0.05);
}

/* 富媒体消息(转账/图片/位置等) 去除气泡背景 */
.message-bubble.rich-bubble .content {
    background-color: transparent !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
}
/* 去除小三角 */
.message-bubble.rich-bubble .content::before,
.message-bubble.rich-bubble .content::after {
    display: none !important;
}

/* 用户气泡 */
.message-bubble.user .content {
  background-color: #95ec69;
  color: #000;
  margin-right: 12px;
  margin-left: 48px; /* 避免太宽 */
}
/* 用户小三角 */
.message-bubble.user .content::after {
  content: ''; position: absolute; right: -6px; top: 14px;
  width: 0; height: 0;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-left: 6px solid #95ec69;
}

/* AI气泡 */
.message-bubble.ai .content {
  background-color: #ffffff;
  color: #000;
  margin-left: 12px;
  margin-right: 48px;
}
/* AI小三角 */
.message-bubble.ai .content::before {
  content: ''; position: absolute; left: -6px; top: 14px;
  width: 0; height: 0;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-right: 6px solid #ffffff;
}

/* 微信模式下隐藏气泡内的时间戳 */
.timestamp { display: none; } 
`,

    whatsapp: `
/* WhatsApp (修复尾巴版) */
@import url("https://fontsapi.zeoseven.com/69/main/result.css");

.chat-container {
  font-family: "Noto Sans CJK", sans-serif;
  font-weight: 440;
}

.message-wrapper {
  display: flex;
  flex-direction: column; /* WhatsApp 头像通常不显示在气泡旁，或者是隐藏的 */
  gap: 2px;
  margin-bottom: 4px;
  width: 100%;
}

.message-wrapper.user { align-items: flex-end; }
.message-wrapper.ai { align-items: flex-start; }

.message-bubble .content {
  position: relative;
  display: inline-block;
  max-width: 100%;
  padding: 6px 10px 8px 10px;
  font-size: 14px;
  line-height: 1.4;
  word-break: break-word;
  border-radius: 8px;
  box-shadow: 0 1px 0.5px rgba(0,0,0,0.13);
}

/* 富媒体消息 去除气泡背景 */
.message-bubble.rich-bubble .content {
    background-color: transparent !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
}
.message-bubble.rich-bubble .content::before,
.message-bubble.rich-bubble .content::after {
    display: none !important;
}

/* ---- 用户气泡 (右侧) ---- */
.message-bubble.user .content {
  background-color: #e7ffdb;
  color: #000;
  padding-right: 60px; /* 留出时间位置 */
  margin-right: 10px;
  border-top-right-radius: 0; /* 右上角直角，衔接尾巴 */
}

/* 纯 CSS 绘制右侧尖尾巴 */
.message-bubble.user .content::before {
  content: '';
  position: absolute;
  top: 0;
  right: -8px;
  width: 0;
  height: 0;
  border-top: 0px solid transparent;
  border-bottom: 12px solid transparent; /* 下方透明 */
  border-left: 12px solid #e7ffdb; /* 左侧实体颜色，形成向右的尖 */
  clip-path: polygon(0 0, 100% 0, 0 100%); /* 切割成完美的三角形 */
}

/* ---- AI 气泡 (左侧) ---- */
.message-bubble.ai .content {
  background-color: #ffffff;
  color: #111;
  padding-right: 50px;
  margin-left: 10px;
  border-top-left-radius: 0;
}

/* 纯 CSS 绘制左侧尖尾巴 */
.message-bubble.ai .content::before {
  content: '';
  position: absolute;
  top: 0;
  left: -8px;
  width: 0;
  height: 0;
  border-top: 0px solid transparent;
  border-bottom: 12px solid transparent;
  border-right: 12px solid #ffffff;
  clip-path: polygon(0 0, 100% 0, 100% 100%); /* 切割 */
}

.timestamp {
  position: absolute;
  bottom: 3px;
  font-size: 10px;
  color: #667781;
  right: 8px;
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 2px;
}

.read-receipt {
  display: inline-block;
  width: 14px;
  height: 10px;
  background: url('https://i.postimg.cc/FznqJkDd/retouch-2025092806584672.png') no-repeat center/contain;
  margin-left: 3px;
}

.avatar { display: none; }

/* Image tweaks (Legacy support) */
.message-bubble .content:has(img) { background: transparent; box-shadow: none; padding: 0; }
.message-bubble .content:has(img)::before { display: none; }
.message-bubble .content img { border-radius: 8px; display: block; max-width: 240px; height: auto; }
`,

    catEars: `
/* 🐱 猫耳风格 (Cat Ears) - 修复版 */
.message-wrapper {
  display: flex;
  flex-direction: row;
  align-items: flex-end; /* 底部对齐比较可爱 */
  margin-bottom: 20px;
}
.message-wrapper.user { flex-direction: row-reverse; }

.avatar {
  width: 45px; height: 45px;
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
  margin: 0 8px;
  z-index: 2;
}

.message-bubble .content {
  position: relative;
  display: inline-block;
  padding: 12px 16px;
  font-size: 15px;
  line-height: 1.6;
  border-radius: 20px;
  max-width: 100%;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

/* 富媒体消息 去除气泡背景 */
.message-bubble.rich-bubble .content {
    background-color: transparent !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
}
.message-bubble.rich-bubble .content::before,
.message-bubble.rich-bubble .content::after {
    display: none !important;
}

/* User Bubble (Pink) */
.message-bubble.user .content {
  background-color: #fce7f3; /* Pink-100 */
  color: #831843;
  border-top-right-radius: 4px; /* 右上角稍微尖一点 */
  margin-bottom: 10px;
}
/* User Cat Ear */
.message-bubble.user .content::before {
  content: ''; position: absolute; top: -10px; right: 0;
  width: 14px; height: 14px;
  background: inherit;
  /* 一个猫耳形状 */
  clip-path: polygon(0 100%, 100% 0, 100% 100%);
}

/* AI Bubble (White) */
.message-bubble.ai .content {
  background-color: #ffffff;
  color: #374151;
  border-top-left-radius: 4px;
  margin-bottom: 10px;
}
/* AI Cat Ear */
.message-bubble.ai .content::before {
  content: ''; position: absolute; top: -10px; left: 0;
  width: 14px; height: 14px;
  background: inherit;
  clip-path: polygon(0 100%, 0 0, 100% 100%);
}

.timestamp { display: none; }
`,

    line: `
/* LINE 风格 (精修版：微调连续消息间距 + 左移优化) */
@import url("https://fontsapi.zeoseven.com/69/main/result.css");

.chat-container {
    font-family: "Noto Sans CJK", 'Noto Sans TC', sans-serif !important;
    font-weight: 460 !important;
}

/* 基础 Wrapper 配置 */
.message-wrapper {
    display: flex !important;
    flex-direction: row !important;
    align-items: flex-start !important;
    margin-bottom: 0 !important; /* 清除底部间距 */
    margin-top: 12px !important; /* 默认消息组间距 */
    padding-left: 0 !important; /* 确保无左内边距 */
}

/* 连续消息：根据用户需求调整间距 */
.message-wrapper.line-group-continue {
    margin-top: 4px !important;
    margin-bottom: 1px !important;
}

/* 用户方向 */
.message-wrapper.user {
    flex-direction: row-reverse !important;
}

/* --- 头像 --- */
.avatar {
    width: 38px !important;
    height: 38px !important;
    border-radius: 50% !important;
    margin: 0 4px 0 0 !important; /* 减少右侧间距到4px，让气泡靠左 */
    flex-shrink: 0 !important;
    z-index: 2;
    overflow: hidden;
}

/* Line 不显示用户自己的头像 */
.message-wrapper.user .avatar {
    display: none !important; 
}

/* 连续消息：隐藏 AI 头像 (visibility: hidden 保留占位) */
.message-wrapper.line-group-continue.ai .avatar {
    visibility: hidden !important; 
}

/* --- 气泡基础 --- */
.message-bubble .content {
    position: relative !important;
    padding: 9px 13px !important;
    border-radius: 18px !important;
    max-width: 100% !important;
    word-wrap: break-word !important;
    font-size: 15px !important;
    line-height: 1.4 !important;
    box-shadow: none !important;
}

/* 富媒体消息 去除气泡背景 */
.message-bubble.rich-bubble .content {
    background-color: transparent !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
}
.message-bubble.rich-bubble .content::before,
.message-bubble.rich-bubble .content::after {
    display: none !important;
}

/* --- AI (左侧) 气泡 --- */
.message-bubble.ai .content {
    background-color: #ffffff !important;
    color: #111 !important;
    margin-left: 0 !important; /* 移除左侧额外间距 */
    border: 1px solid #f0f0f0 !important;
}

/* AI 纯 CSS 尾巴 (仅第一条消息显示) */
.message-bubble.ai .content::before {
    content: '' !important;
    position: absolute !important;
    top: 12px !important;
    left: -7px !important;
    width: 0 !important;
    height: 0 !important;
    border-top: 5px solid transparent !important;
    border-bottom: 5px solid transparent !important;
    border-right: 8px solid #ffffff !important;
    transform: rotate(10deg);
}
/* 连续消息隐藏尾巴 */
.message-wrapper.line-group-continue.ai .message-bubble.ai .content::before {
    display: none !important;
}
/* 连续消息气泡圆角微调 */
.message-wrapper.line-group-continue.ai .message-bubble.ai .content {
    border-top-left-radius: 18px !important; 
}


/* --- 用户 (右侧) 气泡 --- */
.message-wrapper.user {
    margin-right: 8px; /* 给用户气泡右侧留点空隙 */
}
.message-bubble.user .content {
    background-color: #8ce86d !important; /* Line Green */
    color: #000000 !important;
    margin-right: 4px !important;
    border: 1px solid #7ed660 !important;
}

/* 用户 纯 CSS 尾巴 */
.message-bubble.user .content::before {
    content: '' !important;
    position: absolute !important;
    top: 12px !important;
    right: -7px !important;
    width: 0 !important;
    height: 0 !important;
    border-top: 5px solid transparent !important;
    border-bottom: 5px solid transparent !important;
    border-left: 8px solid #8ce86d !important;
    transform: rotate(-10deg);
}

/* 连续消息隐藏尾巴 */
.message-wrapper.line-group-continue.user .message-bubble.user .content::before {
    display: none !important;
}


/* --- 既读与时间戳 --- */
.timestamp {
    position: absolute !important;
    bottom: 0px !important;
    font-size: 10px !important;
    color: #555555 !important;
    white-space: nowrap !important;
    display: block !important;
    transform: scale(0.9);
}

/* 用户发的消息：时间在左侧 */
.message-wrapper.user .timestamp {
    right: 100% !important; /* 气泡左侧 */
    margin-right: 6px !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: flex-end !important;
    justify-content: flex-end !important;
}

/* 既读文字 */
.message-wrapper.user .read-receipt::after {
    content: '既讀';
    font-size: 10px;
    color: #555;
}
/* 隐藏原来的图片既读 */
.message-wrapper.user .read-receipt {
    background: none !important;
    width: auto !important;
    height: auto !important;
    margin: 0 !important;
}

/* AI发的消息：时间在右侧 */
.message-wrapper.ai .timestamp {
    left: 100% !important; /* 气泡右侧 */
    margin-left: 6px !important;
    bottom: 2px !important;
}

/* 去除图片背景 (Legacy fallback) */
.message-bubble .content:has(img) {
    background: transparent !important;
    padding: 0 !important;
    border: none !important;
}
.message-bubble .content:has(img)::before {
    display: none !important;
}
`
};

export const PRESET_STYLES = {
    catEars: {}, pinkTransparent: {}, beigeTransparent: {}, darkRedTransparent: {}, catGlass: {}
};
