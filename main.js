var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => WriterWordCountPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  showOriginalWordCount: true,
  displayFormat: "zh_punct_word",
  showLabels: true,
  customSuffix: "\u5B57"
};
function countText(text) {
  let han = 0;
  let punctuation = 0;
  const englishWordMatches = text.match(/[a-zA-Z]+/g);
  const englishWords = englishWordMatches ? englishWordMatches.length : 0;
  const englishChars = englishWordMatches ? englishWordMatches.reduce((sum, w) => sum + w.length, 0) : 0;
  const numberMatches = text.match(/[0-9]+/g);
  const numberGroups = numberMatches ? numberMatches.length : 0;
  const numberChars = numberMatches ? numberMatches.reduce((sum, n) => sum + n.length, 0) : 0;
  let newlines = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 19968 && code <= 40959 || code >= 13312 && code <= 19903) {
      han++;
      continue;
    }
    if (code >= 12288 && code <= 12351 || // CJK 符号标点
    code >= 65280 && code <= 65519 || // 全角 ASCII
    code >= 8208 && code <= 8231 || // 破折号、省略号等
    code === 8220 || code === 8221 || // 左右双引号
    code === 8216 || code === 8217) {
      punctuation++;
      continue;
    }
    if (code === 10) {
      newlines++;
    }
  }
  const totalChars = text.length;
  const nonWhitespaceChars = text.replace(/\n/g, "").replace(/\r/g, "").replace(/ /g, "").replace(/\t/g, "").length;
  return {
    han,
    punctuation,
    englishWords,
    englishChars,
    numberGroups,
    numberChars,
    totalChars,
    nonWhitespaceChars,
    newlines
  };
}
function getActiveEditorContent(app) {
  const view = app.workspace.getActiveViewOfType(import_obsidian.MarkdownView);
  if (!view)
    return null;
  return view.editor.getValue();
}
var WriterWordCountPlugin = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.statusBarItem = null;
    this.timer = null;
    this.contentCache = null;
    this.countCache = null;
  }
  async onload() {
    await this.loadSettings();
    this.statusBarItem = this.addStatusBarItem();
    this.statusBarItem.addClass("writer-word-count-statusbar");
    this.statusBarItem.onclick = () => {
      this.cycleDisplayFormat();
    };
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.scheduleUpdate();
      })
    );
    this.registerEvent(
      this.app.workspace.on("editor-change", () => {
        this.scheduleUpdate();
      })
    );
    this.addSettingTab(new WriterWordCountSettingTab(this.app, this));
    this.scheduleUpdate();
  }
  onunload() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
  /**
   * 延迟更新，避免高频触发
   */
  scheduleUpdate() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
    }
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.updateDisplay();
    }, 150);
  }
  /**
   * 更新状态栏显示
   */
  updateDisplay() {
    if (!this.statusBarItem)
      return;
    const content = getActiveEditorContent(this.app);
    if (content === null) {
      this.statusBarItem.textContent = "";
      return;
    }
    const result = countText(content);
    const obsidianWordCount = result.han + result.englishWords;
    const writerWordCount = result.han + result.punctuation + result.englishWords;
    this.statusBarItem.empty();
    if (this.settings.displayFormat === "zh_only") {
      this.appendValue(this.statusBarItem, result.han, "\u6C49\u5B57");
    } else if (this.settings.displayFormat === "all") {
      this.appendValue(this.statusBarItem, result.han, "\u6C49");
      this.appendSeparator(this.statusBarItem);
      this.appendValue(this.statusBarItem, result.punctuation, "\u6807");
      this.appendSeparator(this.statusBarItem);
      this.appendValue(this.statusBarItem, result.englishWords, "\u82F1");
      this.appendSeparator(this.statusBarItem);
      this.appendValue(this.statusBarItem, result.totalChars, "\u7B26");
    } else {
      this.appendValue(this.statusBarItem, writerWordCount, this.settings.customSuffix);
      if (this.settings.showOriginalWordCount && obsidianWordCount !== writerWordCount) {
        this.appendSeparator(this.statusBarItem);
        this.appendLabel(this.statusBarItem, "Obsidian");
        this.appendValue(this.statusBarItem, obsidianWordCount, "");
      }
    }
  }
  appendValue(el, value, suffix) {
    const span = el.createSpan({ cls: "wwc-value" });
    span.textContent = value.toLocaleString() + (suffix ? suffix : "");
  }
  appendLabel(el, label) {
    const span = el.createSpan({ cls: "wwc-label" });
    span.textContent = label;
  }
  appendSeparator(el) {
    const span = el.createSpan({ cls: "wwc-separator" });
    span.textContent = " / ";
  }
  /**
   * 切换显示格式
   */
  cycleDisplayFormat() {
    const formats = [
      "zh_punct_word",
      "zh_only",
      "all"
    ];
    const currentIdx = formats.indexOf(this.settings.displayFormat);
    this.settings.displayFormat = formats[(currentIdx + 1) % formats.length];
    this.saveSettings();
    this.updateDisplay();
  }
  async loadSettings() {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
};
var WriterWordCountSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Writer Word Count - \u8BBE\u7F6E" });
    new import_obsidian.Setting(containerEl).setName("\u663E\u793A Obsidian \u539F\u7248\u5B57\u6570").setDesc(
      "\u5F53\u4F5C\u5BB6\u52A9\u624B\u5B57\u6570\u4E0E\u539F\u7248\u4E0D\u4E00\u81F4\u65F6\uFF0C\u540C\u65F6\u663E\u793A Obsidian \u8BA1\u6570\uFF08\u6C49\u5B57+\u82F1\u6587\u5355\u8BCD\uFF09\u4F5C\u4E3A\u5BF9\u6BD4\u3002"
    ).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.showOriginalWordCount).onChange(async (value) => {
        this.plugin.settings.showOriginalWordCount = value;
        await this.plugin.saveSettings();
        this.plugin.scheduleUpdate();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u9ED8\u8BA4\u663E\u793A\u683C\u5F0F").setDesc("\u70B9\u51FB\u72B6\u6001\u680F\u53EF\u5FAA\u73AF\u5207\u6362\u663E\u793A\u6A21\u5F0F\u3002").addDropdown(
      (dropdown) => dropdown.addOption("zh_punct_word", "\u4F5C\u5BB6\u52A9\u624B\u5B57\u6570\uFF08\u6C49\u5B57+\u6807\u70B9+\u82F1\u6587\u8BCD\uFF09").addOption("zh_only", "\u4EC5\u6C49\u5B57\u6570").addOption("all", "\u591A\u7EF4\u7EDF\u8BA1\uFF08\u6C49/\u6807/\u82F1/\u7B26\uFF09").setValue(this.plugin.settings.displayFormat).onChange(async (value) => {
        this.plugin.settings.displayFormat = value;
        await this.plugin.saveSettings();
        this.plugin.scheduleUpdate();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u81EA\u5B9A\u4E49\u540E\u7F00").setDesc('\u5B57\u6570\u7684\u540E\u7F00\u6587\u5B57\uFF0C\u9ED8\u8BA4 "\u5B57"\uFF08\u663E\u793A\u5982 "2699 \u5B57"\uFF09\u3002\u7559\u7A7A\u5219\u53EA\u663E\u793A\u6570\u5B57\u3002').addText(
      (text) => text.setValue(this.plugin.settings.customSuffix).onChange(async (value) => {
        this.plugin.settings.customSuffix = value;
        await this.plugin.saveSettings();
        this.plugin.scheduleUpdate();
      })
    );
    containerEl.createEl("hr");
    const info = containerEl.createEl("div");
    info.style.color = "var(--text-muted)";
    info.style.fontSize = "var(--font-small)";
    info.style.lineHeight = "1.6";
    info.createEl("p", {
      text: "\u8BA1\u6570\u89C4\u5219\u8BF4\u660E\uFF1A"
    });
    const ul = info.createEl("ul");
    ul.createEl("li", {
      text: "\u4F5C\u5BB6\u52A9\u624B\u5B57\u6570 = \u6C49\u5B57 + \u4E2D\u6587\u6807\u70B9 + \u82F1\u6587\u5355\u8BCD\u6570"
    });
    ul.createEl("li", {
      text: "Obsidian \u539F\u7248\u5B57\u6570 = \u6C49\u5B57 + \u82F1\u6587\u5355\u8BCD\u6570\uFF08\u4E0D\u542B\u4E2D\u6587\u6807\u70B9\uFF09"
    });
    ul.createEl("li", {
      text: "\u4E8C\u8005\u7684\u5DEE\u503C\u4E3B\u8981\u6765\u81EA\u4E2D\u6587\u6807\u70B9\uFF08\u5F15\u53F7\u3001\u7834\u6298\u53F7\u3001\u7701\u7565\u53F7\u3001\u9017\u53F7\u53E5\u53F7\u7B49\uFF09"
    });
  }
};
