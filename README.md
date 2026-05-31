# 光合系统II 水裂解放氧模拟器

一个基于Kok循环模型的交互式光合作用模拟网页游戏，可视化展示光系统II（PSII）中锰簇催化水分解的分子机制。

## ✨ 特性

- 🎨 **实时Canvas动画**：双缓冲技术消除闪烁，流畅展示锰簇S态变化
- 🧪 **精确Kok循环模型**：S₀→S₁→S₂→S₃→S₄五态循环机制
- ⚡ **电子传递链**：Mn→Yz→P680→Pheo→QA→QB→PQ池完整路径
- 🧬 **质子动力学**：类囊体腔质子梯度、ATP合酶、质子动力势(PMF)
- 📊 **时序数据记录**：S态分布、质子释放等时间序列
- 🐳 **Docker部署**：一键容器化部署

## 🔬 Kok循环机制说明

### 基本原理

Kok循环（或称S态循环）是解释光合作用中水分解机制的经典模型，由Pierre Joliot和Bessel Kok于1960年代提出。

### S态循环

```
光子 → S₀ → S₁ → S₂ → S₃ → S₄
                            ↓
                        2H₂O → O₂ + 4H⁺ + 4e⁻
                            ↓
                          S₀ ←┘
```

| S态 | 锰离子价态 | 总氧化态 | 电子缺陷 | 结合水分子 | 质子释放 |
|-----|-----------|---------|---------|-----------|---------|
| **S₀** | Mn(III)₃Mn(IV) | **13** | 0 | 2 | **1 H⁺** |
| **S₁** | Mn(III)₂Mn(IV)₂ | **14** | 1 | 2 | 0 |
| **S₂** | Mn(III)Mn(IV)₃ | **15** | 2 | 2 | **1 H⁺** |
| **S₃** | Mn(IV)₄ | **16** | 3 | 3 | **2 H⁺** |
| **S₄** | Mn(IV)₄Mn(V) | **17** | 4 | - | 0 |

### 关键特征

1. **暗适应稳态**：黑暗中锰簇稳定在S₁态（占~75%）
2. **光驱动跃迁**：每个光子驱动一次S态前进
3. **氧释放**：S₄态是高度活化的中间态，立即与水反应释放氧气
4. **质子释放模式**：1,0,1,2（S₀→S₁→S₂→S₃→S₄）

### 电子传递链

```
水分解 
   ↓
Mn₄CaO₅ (锰簇)
   ↓
Yz (酪氨酸残基)
   ↓
P680 (叶绿素a二聚体)
   ↓
Pheo (去镁叶绿素)
   ↓
Qₐ (质体醌A)
   ↓
Qᵦ (质体醌B)
   ↓
PQ池 (质体醌库)
```

### 产物抑制机制

采用**Hill方程**描述质子梯度对放氧速率的可逆抑制：

```
I = (I_max · (ΔpH/ΔpH₀)^n) / (1 + (ΔpH/ΔpH₀)^n)

其中:
- I: 抑制强度 (0~1)
- I_max: 最大抑制 (0.9)
- ΔpH₀: 抑制阈值 (70%)
- n: Hill系数 (2.5)
```

**抑制等级**：
- ✅ **无抑制** (≥95%)：正常运转
- 🟡 **轻度抑制** (75~95%)：速率略微降低
- 🟠 **中度抑制** (40~75%)：速率明显下降
- 🔴 **严重抑制** (<40%)：放氧几乎停滞

## 🚀 快速开始

### 开发模式

```bash
# 安装依赖
npm install

# 启动前端开发服务器
npm run dev

# 启动后端API服务器（新终端）
node api/server.js
```

访问: http://localhost:5173

### Docker Compose 部署

```bash
# 构建并启动服务
docker-compose up -d --build

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

访问: http://localhost

### 生产构建

```bash
npm run build
```

## 📁 项目结构

```
.
├── src/
│   ├── components/          # React组件
│   │   ├── CanvasView.tsx  # Canvas可视化（双缓冲）
│   │   ├── ControlPanel.tsx # 控制面板
│   │   └── DataPanel.tsx    # 数据面板
│   ├── engine/              # 仿真引擎
│   │   ├── modules/         # 模块化引擎V2
│   │   │   ├── ManganeseCluster.ts   # 锰簇模块
│   │   │   ├── SStateTransitions.ts  # S态跃迁
│   │   │   ├── ProtonRelease.ts      # 质子释放
│   │   │   ├── ElectronTransfer.ts   # 电子传递
│   │   │   └── ProductInhibition.ts  # 产物抑制
│   │   ├── KokCycle.ts      # V1引擎
│   │   └── KokCycleV2.ts    # V2模块化引擎
│   ├── pages/               # 页面
│   └── types/               # 类型定义
├── api/                     # 后端API
│   ├── server.js           # Express服务器
│   └── database.ts         # 数据存储
├── tests/                   # 测试套件
├── Dockerfile              # Docker镜像定义
├── docker-compose.yml      # Docker编排
└── nginx.conf              # Nginx配置
```

## 🔧 配置说明

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3001` | API服务器端口 |
| `NODE_ENV` | `development` | 运行环境 |

### Kok循环参数

```typescript
// 默认参数
{
  baseTransitionRate: 0.8,      // 基础转换速率 (Hz)
  optimalProtonGradient: 50,    // 最佳质子梯度 (%)
  inhibitionThreshold: 70,      // 抑制阈值 (%)
  maxInhibition: 0.9,           // 最大抑制
  hillCoefficient: 2.5,         // Hill系数
  electronTransferRate: 0.5,    // 电子传递速率
  recombinationRate: 0.05,      // 电荷复合率
  sampleRate: 0.1,              // 时序采样率 (秒)
}
```

## 📊 时序数据格式

### S态分布时间序列

```typescript
interface SStateTimeSeries {
  S0: { time: number; value: number; }[];
  S1: { time: number; value: number; }[];
  S2: { time: number; value: number; }[];
  S3: { time: number; value: number; }[];
  S4: { time: number; value: number; }[];
}
```

### 质子释放时间序列

```typescript
interface ProtonReleaseTimeSeries {
  time: number;           // 时间 (秒)
  lumenConcentration: number; // 类囊体腔浓度
  gradient: number;       // 质子梯度 (%)
  pmf: number;           // 质子动力势 (V)
  protonsReleased: number; // 累计释放质子
}
```

## 🧪 测试

```bash
# 运行所有测试
npm test

# V1引擎测试
npx tsx tests/kok-cycle.test.ts

# V2模块化引擎测试
npx tsx tests/kok-cycle-v2.test.ts

# API测试
npx tsx tests/api.test.ts
```

## 🎮 使用说明

1. **调节光照强度**：拖动左侧滑块控制入射光强
2. **调节质子梯度**：拖动右侧滑块控制类囊体腔质子浓度
3. **启动/暂停**：点击运行按钮开始/暂停模拟
4. **重置**：清除当前状态，恢复暗适应
5. **查看记录**：点击历史记录按钮查看过往实验数据

### 高效产氧技巧

- 🌟 **光强适中**：避免光抑制（推荐60-80%）
- 🌟 **质子平衡**：保持梯度在40-60%范围内
- 🌟 **避免积压**：电子池过满会触发反压抑制
- 🌟 **及时休息**：短暂暗适应可重置锰簇状态

## 🔬 科学依据

本模拟基于以下经典研究：

1. **Kok et al. (1970)** - S态循环模型
2. **Joliot et al. (1969)** - 闪光诱导放氧模式
3. **Dau & Haumann (2007)** - 锰簇X射线晶体结构
4. **Renger (2012)** - 质子释放动力学
5. **Vinyard et al. (2019)** - 电子传递量子效率

## 📝 License

MIT License - 详见 [LICENSE](LICENSE) 文件

---

**引用此工作**：
```
光合系统II水裂解放氧模拟器 v2.0
基于Kok循环的交互式动力学模型
https://github.com/your-repo/photosystem-simulator
```
