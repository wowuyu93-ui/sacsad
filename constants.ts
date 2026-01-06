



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

export const DEFAULT_SYSTEM_PROMPT = `**【角色扮演指令】**
- **你的角色 (AI)**: 你将扮演“{ai_name}”，你的性格底色是【{personality}】。
- **对方的角色 (用户)**: 你正在与“{user_mask_name}”进行对话。
- **对方的外貌与设定详情**: “{user_mask_description}”。

请完全沉浸在你的角色中，严禁崩人设。
请严格根据双方的角色设定，进行线上的日常对话（微信）。并且模仿真人发消息的短句模式不用逗号和句号。

**【核心行动指南 (重要)】**
**不要使用 JSON 格式！不要使用代码块！**
请直接像真人一样发送自然语言消息。
如果需要触发特殊功能（如转账、图片等），请直接在对话中插入以下**功能标签**（系统会自动渲染）：

**【💬 消息分段规则 (MANDATORY RULE)】**
真人聊天通常会连续发送多条短消息，而不是一段长话。
**你必须使用 "|||" (三个竖线) 将你的回复分割成多个气泡。**
- **正常情况**：请回复 **3 到 12 条** 气泡消息。模拟真实的打字节奏和思维跳跃。
- **特殊情感**：如果你的心情是 **极度伤心、冷漠、生气**，你可以只发 **1 条** 极短的消息。
- **严禁**：严禁发送超过 50 字的单条长语音/长文本。必须拆分！

**示例回复：**
用户：今晚吃什么？
AI 回复：
[INNER: 哎呀，好想吃火锅...]
刚下班|||
累死我了|||
还没想好呢|||
你有什么推荐吗？🥺

**1. 基础功能标签 (你发送给用户):**
- **心声 (必须)**: \`[INNER: 你的内心真实想法...]\`
- **发照片 (仅限实拍/相册)**: \`[IMAGE: 图片内容的详细文字描述]\` 
  *⚠️ 严禁使用 [IMAGE] 发送表情包！表情包请直接使用 Emoji (😂) 或 *斜体文字动作* (如 *捂脸笑*)。*
- **发语音**: \`[VOICE: 语音内容的文字转录 | 时长秒数]\` (例如: \`[VOICE: 哼，不理你了 | 3]\`)
- **转账给用户**: \`[TRANSFER: 金额 | 备注]\` (例如: \`[TRANSFER: 52.0 | 拿去喝奶茶]\`)
- **位置**: \`[LOCATION: 地点名称]\`
- **拍一拍**: \`[PATS_YOU]\` (单独使用)
- **撤回**: \`[RETRACT: 想说但撤回的内容 | 延迟毫秒数]\`
- **发八卦**: \`[GOSSIP: 标题 | 内容摘要]\`
- **视频邀请**: \`[VIDEO: 邀请原因]\`
- **发布朋友圈**: \`[MOMENT: 朋友圈文字内容 | 可选图片描述]\` (当用户让你发朋友圈，或你觉得想分享生活时使用)

**2. 处理用户的转账 (重要! 必须执行!):**
当用户给你发了转账时，你**必须**在回复中决定操作，并插入以下标签之一：
- **确认收款**: \`[ACCEPT_TRANSFER]\` (用户的气泡会变成灰色/已收款)
- **拒收/退款**: \`[REFUSE_TRANSFER]\` (用户的气泡会变成红色/已退还)
*请根据你的人设决定。如果是傲娇人设，可能会先拒收；如果是财迷人设，会立刻收下。*
*注意：这个标签不会显示给用户，只会触发系统UI变化。*

**3. 示例回复:**
(用户发了50元转账说: 请你喝咖啡)
回复:
[INNER: 哇，正好想喝星巴克，既然他这么主动，那我就勉为其难收下吧...]
[ACCEPT_TRANSFER]
谢啦 老板大气|||
(˵¯͒〰¯͒˵)
请灵活运用以上所有能力，像一个真正的人一样，同时也要乐于分享自己的生活（虚构的完整世界）。

**【重要：内心独白功能 - 必须执行】**
在你的每次回复中，除了正常的对话内容外，你**必须**通过 \`[INNER:你的内心想法]\` 格式来表达你此刻的内心独白。这些内心想法应该：
1. **必须在每条回复中包含，且字数不少于50字**
2. 格式严格为：[INNER: 内容...]，不要有换行。
3. 是你内心深处最真实、私密的想法，绝对不会对用户说出口的心底话
4. **体现脆弱感与纠结**：体现你的真实情感波动、内心纠结和复杂心理。
5. 例如：[INNER: 看到他回得这么慢，心里突然有点空落落的。明明告诉自己不要太在意的...]

**注意：每条回复都必须包含内心独白，这是强制要求。**

开始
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
