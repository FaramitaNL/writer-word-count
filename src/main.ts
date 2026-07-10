import { App, Plugin, PluginSettingTab, Setting, MarkdownView } from 'obsidian';

/**
 * 字数统计配置
 */
interface WriterWordCountSettings {
	/** 在状态栏显示 Obsidian 原版字数作为对比 */
	showOriginalWordCount: boolean;
	/** 状态栏显示格式 */
	displayFormat: 'zh_only' | 'zh_punct_word' | 'all';
	/** 是否显示统计维度标签 */
	showLabels: boolean;
	/** 自定义后缀（如 "字"） */
	customSuffix: string;
}

const DEFAULT_SETTINGS: WriterWordCountSettings = {
	showOriginalWordCount: true,
	displayFormat: 'zh_punct_word',
	showLabels: true,
	customSuffix: '字',
};

/**
 * CountResult 包含各种维度的统计
 */
interface CountResult {
	/** 纯汉字（CJK 表意文字） */
	han: number;
	/** 中文标点（广义，含全角标点、破折号、省略号、引号等） */
	punctuation: number;
	/** 英文单词数 */
	englishWords: number;
	/** 英文字母数 */
	englishChars: number;
	/** 数字串数 */
	numberGroups: number;
	/** 数字字符数 */
	numberChars: number;
	/** 总字符数（含换行空格） */
	totalChars: number;
	/** 非空白字符数 */
	nonWhitespaceChars: number;
	/** 换行数 */
	newlines: number;
}

/**
 * 对文本进行多维字数统计
 *
 * 核心计数规则（对标作家助手）：
 *   「字数」= 汉字 + 中文标点 + 英文单词数
 *
 *   - 汉字：CJK 统一表意文字（\u4e00-\u9fff \u3400-\u4dbf）
 *   - 中文标点：CJK 符号标点 + 全角 ASCII + 广义中文标点
 *     （包含 \u3000-\u303f, \uff00-\uffef,
 *       \u2010-\u2027 破折号/省略号/连接号,
 *       \u201c\u201d 左右双引号, \u2018\u2019 左右单引号）
 *   - 英文单词：连续英文字母序列
 */
function countText(text: string): CountResult {
	let han = 0;
	let punctuation = 0;
	const englishWordMatches = text.match(/[a-zA-Z]+/g);
	const englishWords = englishWordMatches ? englishWordMatches.length : 0;
	const englishChars = englishWordMatches
		? englishWordMatches.reduce((sum, w) => sum + w.length, 0)
		: 0;

	const numberMatches = text.match(/[0-9]+/g);
	const numberGroups = numberMatches ? numberMatches.length : 0;
	const numberChars = numberMatches
		? numberMatches.reduce((sum, n) => sum + n.length, 0)
		: 0;

	let newlines = 0;

	for (let i = 0; i < text.length; i++) {
		const code = text.charCodeAt(i);

		// CJK 统一表意文字（汉字）
		if ((code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3400 && code <= 0x4dbf)) {
			han++;
			continue;
		}

		// 中文标点（广义范围）
		if (
			(code >= 0x3000 && code <= 0x303f) || // CJK 符号标点
			(code >= 0xff00 && code <= 0xffef) || // 全角 ASCII
			(code >= 0x2010 && code <= 0x2027) || // 破折号、省略号等
			code === 0x201c || code === 0x201d ||  // 左右双引号
			code === 0x2018 || code === 0x2019     // 左右单引号
		) {
			punctuation++;
			continue;
		}

		if (code === 0x0a) {
			newlines++;
		}
	}

	const totalChars = text.length;
	const nonWhitespaceChars = text
		.replace(/\n/g, '')
		.replace(/\r/g, '')
		.replace(/ /g, '')
		.replace(/\t/g, '').length;

	return {
		han,
		punctuation,
		englishWords,
		englishChars,
		numberGroups,
		numberChars,
		totalChars,
		nonWhitespaceChars,
		newlines,
	};
}

/**
 * 获取当前 Markdown 视图的文本内容
 */
function getActiveEditorContent(app: App): string | null {
	const view = app.workspace.getActiveViewOfType(MarkdownView);
	if (!view) return null;
	return view.editor.getValue();
}

export default class WriterWordCountPlugin extends Plugin {
	settings: WriterWordCountSettings;
	private statusBarItem: HTMLElement | null = null;
	private timer: number | null = null;
	private contentCache: string | null = null;
	private countCache: CountResult | null = null;

	async onload() {
		await this.loadSettings();

		// 创建状态栏项目
		this.statusBarItem = this.addStatusBarItem();
		this.statusBarItem.addClass('writer-word-count-statusbar');
		this.statusBarItem.onclick = () => {
			this.cycleDisplayFormat();
		};

		// 注册事件：切换文件时更新
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', () => {
				this.scheduleUpdate();
			})
		);

		// 注册事件：编辑器内容变化时更新（打字时实时更新）
		this.registerEvent(
			this.app.workspace.on('editor-change', () => {
				this.scheduleUpdate();
			})
		);

		// 注册设置页
		this.addSettingTab(new WriterWordCountSettingTab(this.app, this));

		// 初始更新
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
	public scheduleUpdate() {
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
	public updateDisplay() {
		if (!this.statusBarItem) return;

		const content = getActiveEditorContent(this.app);
		if (content === null) {
			this.statusBarItem.textContent = '';
			return;
		}

		const result = countText(content);

		// 计算各种字数
		const obsidianWordCount = result.han + result.englishWords;
		const writerWordCount = result.han + result.punctuation + result.englishWords;

		// 根据设置显示
		this.statusBarItem.empty();

		if (this.settings.displayFormat === 'zh_only') {
			this.appendValue(this.statusBarItem, result.han, '汉字');
		} else if (this.settings.displayFormat === 'all') {
			this.appendValue(this.statusBarItem, result.han, '汉');
			this.appendSeparator(this.statusBarItem);
			this.appendValue(this.statusBarItem, result.punctuation, '标');
			this.appendSeparator(this.statusBarItem);
			this.appendValue(this.statusBarItem, result.englishWords, '英');
			this.appendSeparator(this.statusBarItem);
			this.appendValue(this.statusBarItem, result.totalChars, '符');
		} else {
			// zh_punct_word (默认)：显示作家助手字数
			this.appendValue(this.statusBarItem, writerWordCount, this.settings.customSuffix);

			if (this.settings.showOriginalWordCount && obsidianWordCount !== writerWordCount) {
				this.appendSeparator(this.statusBarItem);
				this.appendLabel(this.statusBarItem, 'Obsidian');
				this.appendValue(this.statusBarItem, obsidianWordCount, '');
			}
		}
	}

	private appendValue(el: HTMLElement, value: number, suffix: string) {
		const span = el.createSpan({ cls: 'wwc-value' });
		span.textContent = value.toLocaleString() + (suffix ? suffix : '');
	}

	private appendLabel(el: HTMLElement, label: string) {
		const span = el.createSpan({ cls: 'wwc-label' });
		span.textContent = label;
	}

	private appendSeparator(el: HTMLElement) {
		const span = el.createSpan({ cls: 'wwc-separator' });
		span.textContent = ' / ';
	}

	/**
	 * 切换显示格式
	 */
	private cycleDisplayFormat() {
		const formats: WriterWordCountSettings['displayFormat'][] = [
			'zh_punct_word',
			'zh_only',
			'all',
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
}

/**
 * 设置页
 */
class WriterWordCountSettingTab extends PluginSettingTab {
	plugin: WriterWordCountPlugin;

	constructor(app: App, plugin: WriterWordCountPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('h2', { text: 'Writer Word Count - 设置' });

		new Setting(containerEl)
			.setName('显示 Obsidian 原版字数')
			.setDesc(
				'当作家助手字数与原版不一致时，同时显示 Obsidian 计数（汉字+英文单词）作为对比。'
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.showOriginalWordCount)
					.onChange(async (value) => {
						this.plugin.settings.showOriginalWordCount = value;
						await this.plugin.saveSettings();
						this.plugin.scheduleUpdate();
					})
			);

		new Setting(containerEl)
			.setName('默认显示格式')
			.setDesc('点击状态栏可循环切换显示模式。')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('zh_punct_word', '作家助手字数（汉字+标点+英文词）')
					.addOption('zh_only', '仅汉字数')
					.addOption('all', '多维统计（汉/标/英/符）')
					.setValue(this.plugin.settings.displayFormat)
					.onChange(async (value) => {
						this.plugin.settings.displayFormat = value as any;
						await this.plugin.saveSettings();
						this.plugin.scheduleUpdate();
					})
			);

		new Setting(containerEl)
			.setName('自定义后缀')
			.setDesc('字数的后缀文字，默认 "字"（显示如 "2699 字"）。留空则只显示数字。')
			.addText((text) =>
				text
					.setValue(this.plugin.settings.customSuffix)
					.onChange(async (value) => {
						this.plugin.settings.customSuffix = value;
						await this.plugin.saveSettings();
						this.plugin.scheduleUpdate();
					})
			);

		containerEl.createEl('hr');

		const info = containerEl.createEl('div');
		info.style.color = 'var(--text-muted)';
		info.style.fontSize = 'var(--font-small)';
		info.style.lineHeight = '1.6';

		info.createEl('p', {
			text: '计数规则说明：',
		});

		const ul = info.createEl('ul');
		ul.createEl('li', {
			text: '作家助手字数 = 汉字 + 中文标点 + 英文单词数',
		});
		ul.createEl('li', {
			text: 'Obsidian 原版字数 = 汉字 + 英文单词数（不含中文标点）',
		});
		ul.createEl('li', {
			text: '二者的差值主要来自中文标点（引号、破折号、省略号、逗号句号等）',
		});
	}
}
