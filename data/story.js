/* AUTO-GENERATED from data/story.json by scripts/build-data.mjs. Do not edit by hand. */
window.NG_STORY = {
  "meta": {
    "id": "survive-or-destroy",
    "title": "生存还是毁灭",
    "subtitle": "SURVIVE / OR / DESTROY",
    "kicker": "互动文字冒险 · MVP 0.1",
    "tagline": "走钢丝的人，不能往下看。",
    "intro": "一部关于恐惧、分心、关系与选择的心理惊悚文字游戏。小学的闪回、初中的结算、高中的双重生活——所有选择都会留下痕迹。",
    "contentNote": "本作含心理压力、家庭与校园冲突、物质使用等虚构描写，不构成任何医疗或用药建议。",
    "crisisNote": "如果你正处在现实危机中，请优先联系身边可信任的人或当地紧急援助。",
    "version": "0.1.0-mvp",
    "storyVersion": 1,
    "saveVersion": 1
  },
  "toneLevels": [
    {
      "id": "calm",
      "label": "低鸣",
      "max": 24
    },
    {
      "id": "tense",
      "label": "紧绷",
      "max": 49
    },
    {
      "id": "high",
      "label": "高压",
      "max": 77
    },
    {
      "id": "overload",
      "label": "过载",
      "max": 100
    }
  ],
  "vars": [
    {
      "id": "fear",
      "label": "恐惧",
      "short": "惧",
      "default": 12,
      "min": 0,
      "max": 100,
      "description": "底噪会随章节抬升；来源会随处境改变。"
    },
    {
      "id": "distract",
      "label": "分心",
      "short": "分",
      "default": 20,
      "min": 0,
      "max": 100,
      "description": "刷帖、逃避与失眠都在偷走注意力，影响中考分流与高中开局。"
    },
    {
      "id": "charm",
      "label": "容貌 / 状态",
      "short": "容",
      "default": 56,
      "min": 0,
      "max": 100,
      "description": "你看起来还行吗？它决定某些门是否愿意为你打开。"
    },
    {
      "id": "social",
      "label": "社交 / 羁绊",
      "short": "社",
      "default": 40,
      "min": 0,
      "max": 100,
      "description": "还愿意找谁、还有谁愿意找你。高值可在危机节点触发阻止与关怀。"
    },
    {
      "id": "pharm_lore",
      "label": "药理 / 黑话",
      "short": "药",
      "default": 16,
      "min": 0,
      "max": 100,
      "description": "看懂黑话与术语的程度。知道得更多，不一定更安全。"
    }
  ],
  "flags": [
    {
      "id": "has_dog",
      "label": "狗还在家",
      "default": true,
      "type": "boolean",
      "key": true,
      "description": "这个家里至少还有一个活物会等你回来。"
    },
    {
      "id": "flag_hide",
      "label": "藏着没扔",
      "default": false,
      "type": "boolean",
      "key": true,
      "description": "铁盒还在楼道消防栓后面。"
    },
    {
      "id": "lie_diuretic",
      "label": "利尿剂谎言",
      "default": false,
      "type": "boolean",
      "key": true,
      "description": "你说：“只是利尿剂吃完了。”"
    },
    {
      "id": "flag_feed",
      "label": "狗喂过了",
      "default": false,
      "type": "boolean",
      "key": true,
      "description": "至少有一件事按时完成了。"
    },
    {
      "id": "exam_result",
      "label": "中考结果",
      "default": "pending",
      "type": "enum",
      "key": true,
      "description": "第 2 章正式内容写入的结算槽位。",
      "options": [
        {
          "value": "pending",
          "label": "待定"
        },
        {
          "value": "passed",
          "label": "过线"
        },
        {
          "value": "streamed",
          "label": "分流"
        },
        {
          "value": "unknown",
          "label": "悬置"
        }
      ]
    },
    {
      "id": "ending_break_free",
      "label": "破局生还",
      "default": false,
      "type": "boolean",
      "slot": true,
      "endingId": "break_free"
    },
    {
      "id": "ending_scarred",
      "label": "带伤续行",
      "default": false,
      "type": "boolean",
      "slot": true,
      "endingId": "scarred"
    },
    {
      "id": "ending_lucky",
      "label": "侥幸幸存",
      "default": false,
      "type": "boolean",
      "slot": true,
      "endingId": "lucky"
    },
    {
      "id": "ending_dark",
      "label": "黑暗线收束",
      "default": false,
      "type": "boolean",
      "slot": true,
      "endingId": "dark"
    }
  ],
  "chapters": [
    {
      "id": 0,
      "key": "prologue",
      "label": "序章",
      "title": "埋药与门锁没电",
      "subtitle": "八年级暑假",
      "time": "八年级暑假",
      "fearFloor": 8,
      "status": "test",
      "nodeId": "prologue_01",
      "focus": "建立核心处境、恐惧底噪与第一批选择。"
    },
    {
      "id": 1,
      "key": "ch1",
      "label": "第 1 章",
      "title": "认知溯源",
      "subtitle": "小学 → 初二 · 闪回",
      "time": "闪回",
      "fearFloor": 18,
      "status": "placeholder",
      "nodeId": "ch1_stub",
      "focus": "第一次听见黑话、第一次意识到自己与别人的区别。"
    },
    {
      "id": 2,
      "key": "ch2",
      "label": "第 2 章",
      "title": "语言债与中考结算",
      "subtitle": "初二下 → 初三",
      "time": "初二下—初三",
      "fearFloor": 28,
      "status": "placeholder",
      "nodeId": "ch2_stub",
      "focus": "分心值结算中考分流，exam_result 在此写入。"
    },
    {
      "id": 3,
      "key": "ch3",
      "label": "第 3 章",
      "title": "双重生活与社交起手",
      "subtitle": "高一",
      "time": "高一",
      "fearFloor": 40,
      "status": "placeholder",
      "nodeId": "ch3_stub",
      "focus": "新环境、社交起手与双重生活的第一道缝。"
    },
    {
      "id": 4,
      "key": "ch4",
      "label": "第 4 章",
      "title": "消耗战与暴露风险",
      "subtitle": "高二",
      "time": "高二",
      "fearFloor": 52,
      "status": "placeholder",
      "nodeId": "ch4_stub",
      "focus": "长期消耗、关系维护与暴露风险。"
    },
    {
      "id": 5,
      "key": "ch5",
      "label": "第 5 章",
      "title": "高压与黑线预检定",
      "subtitle": "高三上",
      "time": "高三上",
      "fearFloor": 64,
      "status": "placeholder",
      "nodeId": "ch5_stub",
      "focus": "高压累积，对照四种结局做预检定。"
    },
    {
      "id": 6,
      "key": "ch6",
      "label": "第 6 章",
      "title": "生存还是毁灭",
      "subtitle": "高三下 · 结局收束",
      "time": "高三下",
      "fearFloor": 72,
      "status": "placeholder",
      "nodeId": "ch6_stub",
      "focus": "收束到四个结局槽位。"
    }
  ],
  "startNode": "prologue_01",
  "endings": [
    {
      "id": "break_free",
      "slot": 1,
      "priority": 20,
      "kicker": "ENDING 01 / 04",
      "title": "破局生还",
      "subtitle": "THE DOOR OPENS",
      "conditionHint": "羁绊 ≥ 58、药理 / 黑话 ≥ 45、恐惧 < 80，且没有“藏着没扔”。",
      "condition": {
        "all": [
          {
            "var": "social",
            "gte": 58
          },
          {
            "var": "pharm_lore",
            "gte": 45
          },
          {
            "var": "fear",
            "lt": 80
          },
          {
            "flag": "flag_hide",
            "eq": false
          }
        ]
      },
      "effects": {
        "varsDelta": {
          "fear": -6
        },
        "fearSource": "把门打开"
      },
      "text": [
        "你把门打开。不是电影里那种打开——没有追光，也没有谁在外面等你。只是你把手机递出去，说了一句很不成样子的话：“我可能撑不住了。”",
        "对方沉默了几秒。那几秒里，你把这辈子的倒霉事都复习了一遍。然后对方说：“你在哪，我来。”",
        "后面的事情很琐碎：请假、排队、填表、把东西交出去、在走廊里等很久。你并没有突然变得热爱生活。只是第二天醒来，窗帘缝里有一条很窄的光，你没有立刻把脸埋回去。",
        "事情没有变好，只是开始有人和你一起处理。这已经比你原来计划的那种结局，多出了很多麻烦，也多出了很多以后。"
      ]
    },
    {
      "id": "scarred",
      "slot": 2,
      "priority": 30,
      "kicker": "ENDING 02 / 04",
      "title": "带伤续行",
      "subtitle": "WALK IT OFF, SLOWLY",
      "conditionHint": "羁绊 ≥ 38、恐惧 < 92，且未满足“破局生还”条件。",
      "condition": {
        "all": [
          {
            "var": "social",
            "gte": 38
          },
          {
            "var": "fear",
            "lt": 92
          }
        ]
      },
      "text": [
        "结算下来，你既没有彻底垮掉，也没有真正脱身。成绩单、病历单、家里的沉默，都被你叠好塞进同一个抽屉。",
        "你学会了一套新的说法：什么时候该笑，什么时候该把话题岔开，什么时候该消失一阵。这套说法很管用，管用到你偶尔分不清哪一句是真话。",
        "高考结束那天，你走出考场，太阳很大。你忽然发现，“带伤续行”不是一句狠话，它只是字面意思：伤口还在，路也还在。你决定先走一段再说。"
      ]
    },
    {
      "id": "lucky",
      "slot": 3,
      "priority": 40,
      "kicker": "ENDING 03 / 04",
      "title": "侥幸幸存",
      "subtitle": "NOT CAUGHT, NOT YET",
      "conditionHint": "未满足其余结局条件时的兜底：不是赢了，只是还没被清算。",
      "condition": {
        "always": true
      },
      "text": [
        "你什么都没解决，只是没有被抓住。分心替你挡了一刀，谎言替你拖了一学期，运气替你补上了最后那个缺口。",
        "铃声照常响，人群照常往食堂走。你混在里面，像一张没被抽查到的假钞。",
        "晚上回到家，你把门关上，听见锁舌咔哒一声。这一次它没有坏。你站在门口，后知后觉地出了一身冷汗。"
      ]
    },
    {
      "id": "dark",
      "slot": 4,
      "priority": 10,
      "kicker": "ENDING 04 / 04",
      "title": "黑暗线收束",
      "subtitle": "THE DARK LINE",
      "conditionHint": "恐惧 ≥ 82，或羁绊 < 22，或“藏着没扔”且羁绊 < 38。",
      "condition": {
        "any": [
          {
            "var": "fear",
            "gte": 82
          },
          {
            "var": "social",
            "lt": 22
          },
          {
            "all": [
              {
                "flag": "flag_hide",
                "eq": true
              },
              {
                "var": "social",
                "lt": 38
              }
            ]
          }
        ]
      },
      "text": [
        "你继续往里走。外面的声音越来越小，最后只剩下自己的脚步，和某种很规律的、像在数数的呼吸。",
        "那些本该说出口的话，被你一句一句咽回去，咽成了沉甸甸的石头。你开始觉得这样也不错：没有人看见，就约等于没有发生。",
        "很久以后，外面的人只听见一声很轻的关门声。没有人知道门是从里面反锁的，也没有人知道，你曾在门口站过很久。"
      ]
    }
  ],
  "devPresets": {
    "break_free": {
      "vars": {
        "fear": 48,
        "distract": 34,
        "charm": 56,
        "social": 64,
        "pharm_lore": 58
      },
      "flags": {
        "flag_hide": false,
        "lie_diuretic": true,
        "flag_feed": true,
        "exam_result": "passed"
      }
    },
    "scarred": {
      "vars": {
        "fear": 70,
        "distract": 58,
        "charm": 46,
        "social": 46,
        "pharm_lore": 34
      },
      "flags": {
        "flag_hide": true,
        "lie_diuretic": true,
        "flag_feed": true,
        "exam_result": "passed"
      }
    },
    "lucky": {
      "vars": {
        "fear": 76,
        "distract": 68,
        "charm": 42,
        "social": 32,
        "pharm_lore": 22
      },
      "flags": {
        "flag_hide": false,
        "lie_diuretic": false,
        "flag_feed": false,
        "exam_result": "streamed"
      }
    },
    "dark": {
      "vars": {
        "fear": 90,
        "distract": 72,
        "charm": 34,
        "social": 30,
        "pharm_lore": 52
      },
      "flags": {
        "flag_hide": true,
        "lie_diuretic": true,
        "flag_feed": false,
        "exam_result": "streamed"
      }
    }
  },
  "wallFeed": {
    "title": "墙外社群终端",
    "signal": "WALL://OUTSIDE · SIGNAL UNSTABLE",
    "intro": "每条帖子只结算一次。知道得越多，未必越轻松。",
    "posts": [
      {
        "id": "wf_001",
        "tag": "#黑话",
        "handle": "@夜班护士_离线",
        "time": "02:13",
        "floor": "No.0412",
        "body": "把那些没人明说的缩写做成了一张表：哪个科、哪类药、哪种状态会被怎么称呼。帖子很长，你只看懂了一半。看懂的那一半，已经够让你在凌晨两点彻底清醒。",
        "effects": {
          "varsDelta": {
            "pharm_lore": 8,
            "distract": 3,
            "fear": 2
          },
          "fearSource": "刷帖 · 黑话"
        }
      },
      {
        "id": "wf_002",
        "tag": "#经验帖",
        "handle": "@别全信置顶",
        "time": "02:47",
        "floor": "No.0417",
        "body": "“别全信”的十个理由，楼主一条条列得比你班主任还耐心。可你越往下翻，越发现自己在找的是一句保证。这里没有人能给你保证，只有人跟你一样，把同一个问题刷了三百遍。",
        "requires": {
          "var": "pharm_lore",
          "gte": 24
        },
        "effects": {
          "varsDelta": {
            "pharm_lore": 9,
            "distract": 4,
            "fear": 4
          },
          "fearSource": "刷帖 · 确认"
        }
      },
      {
        "id": "wf_003",
        "tag": "#副作用",
        "handle": "@白大褂过敏",
        "time": "03:05",
        "floor": "No.0421",
        "body": "身体不是弹窗，不能点“以后再说”。楼主用很损的口气列了一串小毛病，评论区却没人笑得出来。你把每条症状都往自己身上对了一遍，然后关掉屏幕，又打开。",
        "requires": {
          "var": "pharm_lore",
          "gte": 33
        },
        "effects": {
          "varsDelta": {
            "pharm_lore": 8,
            "distract": 4,
            "fear": 3
          },
          "fearSource": "刷帖 · 副作用"
        }
      },
      {
        "id": "wf_004",
        "tag": "#凌晨",
        "handle": "@上次没来",
        "time": "03:26",
        "floor": "No.0429",
        "body": "“你上次没来，我还以为你退群了。”下面跟了十几条 +1，还有人贴了一张便利店关东煮的照片。没有人问你为什么没来。你盯着那句“下次来啊”看了很久，胸口那块石头松动了一点。",
        "effects": {
          "varsDelta": {
            "social": 6,
            "fear": -3,
            "distract": 2
          },
          "fearSource": "刷帖 · 被记得"
        }
      },
      {
        "id": "wf_005",
        "tag": "#体育课",
        "handle": "@袖口整理师",
        "time": "12:40",
        "floor": "No.0433",
        "body": "如何把袖口拉好，以及为什么总有人假装没看见。帖子里有一半是吐槽体育老师，另一半在认真讲怎么在更衣室里不显得奇怪。你笑了一下，笑完又觉得有点不是滋味。",
        "effects": {
          "varsDelta": {
            "social": 6,
            "charm": 2,
            "distract": 2
          },
          "fearSource": "刷帖 · 体育课"
        }
      },
      {
        "id": "wf_006",
        "tag": "#置顶",
        "handle": "@版规机器人",
        "time": "--:--",
        "floor": "PINNED",
        "body": "版规第一条：禁止问剂量，禁止留联系方式。第二条：别在帖子里替别人下诊断。第三条：如果你已经三天没睡好，先去睡觉，别刷了。你读到第三条，手指停在屏幕上。",
        "requires": {
          "chapter": {
            "gte": 1
          }
        },
        "effects": {
          "varsDelta": {
            "pharm_lore": 4,
            "distract": 2,
            "fear": 1
          },
          "fearSource": "刷帖 · 版规"
        }
      }
    ]
  },
  "nodes": [
    {
      "id": "prologue_01",
      "chapter": 0,
      "scene": "序章 · 八年级暑假",
      "title": "埋药与门锁没电",
      "tags": [
        "门锁没电",
        "旧铁盒",
        "蝉声",
        "塑料袋"
      ],
      "onEnter": {
        "varsDelta": {
          "fear": 4
        },
        "fearSource": "门锁"
      },
      "textByTone": [
        {
          "id": "calm",
          "label": "还能自嘲",
          "when": {
            "var": "fear",
            "lt": 25
          },
          "text": [
            "楼道声控灯坏了，门锁也没电。你站在自家门口，左手拎着便利店塑料袋，右手攥着一个旧铁盒。",
            "铁盒里装着什么，暂时不写。总之不能让家里人先看见。你低头看了一眼时间——下午四点十七分，蝉叫得像整栋楼都在耳鸣。",
            "你先想到的不是害怕，而是一个很没出息的问题：如果现在转身下楼，晚饭是不是就赶不上了。"
          ]
        },
        {
          "id": "tense",
          "label": "手先抖了",
          "when": {
            "var": "fear",
            "lt": 50
          },
          "text": [
            "楼道声控灯坏了，门锁也没电。你站在门口，左手是便利店塑料袋，右手是旧铁盒。塑料袋勒得手指发麻，你却不敢换手。",
            "铁盒里装着什么，暂时不写。你只确定一件事：它不能跟家里人一起出现在饭桌上。门缝里没有光，也没有声音，像里面的人故意在等你先动。",
            "蝉在窗外叫。你听见自己的吞咽声，比蝉还响。"
          ]
        },
        {
          "id": "overload",
          "label": "过载",
          "when": {},
          "text": [
            "门锁没电。声控灯没电。你感觉自己身体里那点用来装没事的电，也快没了。",
            "旧铁盒硌着掌心。便利店塑料袋发出一点不合时宜的响声。你盯着门把手，像盯着一道临时加考的题：进去，还是不进去。",
            "楼道里很闷。你分不清是夏天的问题，还是你的问题。"
          ]
        }
      ],
      "choices": [
        {
          "id": "pro_hide",
          "label": "把铁盒塞进楼道消防栓后面。",
          "hint": "藏好。别回头。",
          "distort": true,
          "goto": "prologue_02",
          "effects": {
            "varsDelta": {
              "fear": 10,
              "distract": 3,
              "social": -8
            },
            "fearSource": "暴露",
            "setFlags": {
              "flag_hide": true
            }
          }
        },
        {
          "id": "pro_carry",
          "label": "把铁盒塞进书包夹层，先进门再说。",
          "hint": "书包比消防栓更安全。大概。",
          "goto": "prologue_02",
          "effects": {
            "varsDelta": {
              "fear": 6,
              "distract": 2,
              "charm": -2
            },
            "fearSource": "悬而未决"
          }
        },
        {
          "id": "pro_feed",
          "label": "先蹲下给狗添粮。它比你先接受现实。",
          "hint": "需要：狗还在家。",
          "goto": "prologue_02",
          "requires": {
            "flag": "has_dog",
            "eq": true
          },
          "lockedHint": "屋里没有狗。这个家里连可以假装没看见你的活物都没有。",
          "effects": {
            "varsDelta": {
              "fear": -2,
              "social": 2
            },
            "fearSource": "狗",
            "setFlags": {
              "flag_feed": true
            }
          }
        },
        {
          "id": "pro_act",
          "label": "拆掉门锁，像没事人一样进去。",
          "hint": "需要：容貌 / 状态 ≥ 70。",
          "goto": "prologue_02",
          "requires": {
            "var": "charm",
            "gte": 70
          },
          "lockedHint": "你演不出那个轻松的笑。眼下的状态，只够你站在门口。",
          "effects": {
            "varsDelta": {
              "fear": 4,
              "charm": 4
            },
            "fearSource": "表演"
          }
        }
      ]
    },
    {
      "id": "prologue_02",
      "chapter": 0,
      "scene": "序章 · 八年级暑假",
      "title": "来电",
      "tags": [
        "手机震动",
        "饭桌",
        "狗爪挠地",
        "傍晚"
      ],
      "onEnter": {
        "varsDelta": {
          "fear": 3
        },
        "fearSource": "关系"
      },
      "textByTone": [
        {
          "id": "calm",
          "label": "还能自嘲",
          "when": {
            "var": "fear",
            "lt": 25
          },
          "text": [
            "你刚把鞋踢到鞋柜底下，手机就震了。屏幕上跳出一个你没法假装没看见的名字。",
            "狗从客厅探出头，鼻子抽了两下，像在判断你身上有没有带回来什么麻烦。厨房里水声停了，有人在喊你洗手。",
            "你盯着来电界面。接，还是不接——这大概是今天最容易的一道选择题，也是唯一一道没有标准答案的。"
          ]
        },
        {
          "id": "tense",
          "label": "先看门",
          "when": {
            "var": "fear",
            "lt": 50
          },
          "text": [
            "手机在掌心震动，像一只不肯停的虫子。屏幕上的名字亮着，你突然想不起来自己上次跟对方好好说话是什么时候。",
            "狗在脚边转了一圈，爪子刮过地砖。厨房的水声停了。你听见家里人喊你洗手，声音隔着一层门，像从很远的地方传来。",
            "来电还在响。再拖下去，对方会以为你出了什么事。更糟的是，对方可能会真的担心。"
          ]
        },
        {
          "id": "high",
          "label": "只剩按钮",
          "when": {
            "var": "fear",
            "lt": 78
          },
          "text": [
            "手机震得你掌心发麻。屏幕上那个名字像一枚钉子，把你钉在玄关。",
            "厨房传来碗筷碰撞的声音。狗在你脚边嗅来嗅去。你忽然意识到，只要按下接听键，你就得立刻决定用哪一张脸说话。",
            "绿色按钮。红色按钮。两个颜色都很刺眼。"
          ]
        },
        {
          "id": "overload",
          "label": "过载",
          "when": {},
          "text": [
            "来电。门。狗。饭桌。水声。所有东西一起挤进耳朵，像一屋子同时打开的电视。",
            "你盯着屏幕上跳动的名字，手指悬在上面，迟迟没有落下去。你知道，不管选哪个，今晚都不会安静。"
          ]
        }
      ],
      "choices": [
        {
          "id": "call_lie",
          "label": "接起来，用最省事的说法：只是利尿剂吃完了。",
          "hint": "一个谎，换一晚上的清净。",
          "goto": "ch1_stub",
          "effects": {
            "varsDelta": {
              "fear": 5,
              "social": 3,
              "distract": -2
            },
            "fearSource": "谎言",
            "setFlags": {
              "lie_diuretic": true
            }
          }
        },
        {
          "id": "call_silent",
          "label": "接了，但什么也不编；让对方听见你的呼吸。",
          "hint": "把真话露出一条缝。",
          "goto": "ch1_stub",
          "effects": {
            "varsDelta": {
              "fear": 4,
              "social": 4
            },
            "fearSource": "被听见"
          }
        },
        {
          "id": "call_hangup",
          "label": "挂断，点开墙外社群，假装自己只是很忙。",
          "hint": "屏幕不会问你最近怎么样。",
          "distort": true,
          "goto": "ch1_stub",
          "effects": {
            "varsDelta": {
              "fear": 3,
              "social": -4,
              "distract": 5
            },
            "fearSource": "逃避"
          }
        }
      ]
    },
    {
      "id": "ch1_stub",
      "chapter": 1,
      "scene": "第 1 章 · 闪回",
      "title": "认知溯源（占位节点）",
      "tags": [
        "待扩写",
        "小学 → 初二",
        "闪回"
      ],
      "onEnter": {
        "varsDelta": {},
        "fearSource": "章节底噪"
      },
      "text": [
        "【章节占位】这里将展开小学到初二的认知溯源：第一次听见那些词，第一次意识到自己和别人的区别，第一次学会把害怕说成一个玩笑。",
        "本轮 MVP 只搭骨架。该节点的场景、对白、回忆碎片与真实细节，等待后续逐章填入 data/story.json。"
      ],
      "choices": [
        {
          "id": "ch1_continue",
          "label": "让闪回停在这里，推进到下一章（占位）",
          "hint": "第 2 章 · 语言债与中考结算",
          "goto": "ch2_stub",
          "effects": {
            "varsDelta": {}
          }
        }
      ]
    },
    {
      "id": "ch2_stub",
      "chapter": 2,
      "scene": "第 2 章 · 初二下 → 初三",
      "title": "语言债与中考结算（占位节点）",
      "tags": [
        "待扩写",
        "分心结算",
        "exam_result 槽位"
      ],
      "text": [
        "【章节占位】这里将展开初二下到初三的语言债与中考结算：分心值如何折算成分流结果，谎言的利息如何滚进新学期。",
        "预留写入：exam_result（当前值保持为“待定”）。正式剧情将在此根据 distract 与关键 Flag 结算。"
      ],
      "choices": [
        {
          "id": "ch2_continue",
          "label": "跳过占位内容，推进到高三（占位）",
          "hint": "当前 7 个章节共享同一套占位桥；后续逐章替换。",
          "goto": "ch3_stub",
          "effects": {
            "varsDelta": {}
          }
        }
      ]
    },
    {
      "id": "ch3_stub",
      "chapter": 3,
      "scene": "第 3 章 · 高一",
      "title": "双重生活与社交起手（占位节点）",
      "tags": [
        "待扩写",
        "高一",
        "社交起手"
      ],
      "text": [
        "【章节占位】这里将展开高一的双重生活与社交起手：新班级、新名字、新的撒谎对象，以及第一次有人真的记住你。",
        "正式内容将在此接入社交 / 羁绊分支与 wall_feed 新帖子。"
      ],
      "choices": [
        {
          "id": "ch3_continue",
          "label": "继续（占位）",
          "hint": "第 4 章 · 消耗战与暴露风险",
          "goto": "ch4_stub",
          "effects": {
            "varsDelta": {}
          }
        }
      ]
    },
    {
      "id": "ch4_stub",
      "chapter": 4,
      "scene": "第 4 章 · 高二",
      "title": "消耗战与暴露风险（占位节点）",
      "tags": [
        "待扩写",
        "高二",
        "消耗战"
      ],
      "text": [
        "【章节占位】这里将展开高二的消耗战与暴露风险：长期维持的成本、关系的磨损，以及那些差一点就被看见的瞬间。",
        "正式内容将在此提高选择门槛，并开始对隐藏 Flag 施压。"
      ],
      "choices": [
        {
          "id": "ch4_continue",
          "label": "继续（占位）",
          "hint": "第 5 章 · 高压与黑线预检定",
          "goto": "ch5_stub",
          "effects": {
            "varsDelta": {}
          }
        }
      ]
    },
    {
      "id": "ch5_stub",
      "chapter": 5,
      "scene": "第 5 章 · 高三上",
      "title": "高压与黑线预检定（占位节点）",
      "tags": [
        "待扩写",
        "高三上",
        "预检定"
      ],
      "text": [
        "【章节占位】这里将展开高三上的高压与黑线预检定：在真正抵达结局之前，先让玩家看见自己正滑向哪一条收束线。",
        "正式内容将对四种结局条件做中期预检，并给出一次不可逆的收束选择。"
      ],
      "choices": [
        {
          "id": "ch5_continue",
          "label": "继续（占位）",
          "hint": "第 6 章 · 生存还是毁灭",
          "goto": "ch6_stub",
          "effects": {
            "varsDelta": {}
          }
        }
      ]
    },
    {
      "id": "ch6_stub",
      "chapter": 6,
      "scene": "第 6 章 · 高三下",
      "title": "生存还是毁灭（占位节点）",
      "tags": [
        "待扩写",
        "高三下",
        "结局收束"
      ],
      "text": [
        "【章节占位】这里将展开高三下的最终章：所有旧账、旧谎和旧关系一起到期。",
        "走到这里，节点引擎会按当前数值与 Flag 结算 4 个结局槽位之一：破局生还 / 带伤续行 / 侥幸幸存 / 黑暗线收束。"
      ],
      "choices": [
        {
          "id": "ch6_resolve",
          "label": "走到结算 · 生存还是毁灭",
          "hint": "按当前数值与 Flag 收束。",
          "goto": "ending_gate",
          "effects": {
            "varsDelta": {}
          }
        }
      ]
    },
    {
      "id": "ending_gate",
      "chapter": 6,
      "scene": "第 6 章 · 结局收束",
      "title": "生存还是毁灭",
      "tags": [
        "结局判定"
      ],
      "resolveEnding": true
    }
  ]
};
