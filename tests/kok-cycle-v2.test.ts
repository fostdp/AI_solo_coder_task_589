import { KokCycleEngineV2 } from '../src/engine/KokCycleV2';
import { ManganeseCluster, SStateTransitions, ProtonRelease, ElectronTransfer, ProductInhibition } from '../src/engine/modules';

interface TestResult {
  name: string;
  passed: boolean;
  assertion: string;
  actual?: string | number;
  expected?: string | number;
  error?: string;
}

class TestRunner {
  private results: TestResult[] = [];
  private failedCases: TestResult[] = [];

  assert(name: string, passed: boolean, assertion: string, actual?: unknown, expected?: unknown): void {
    const result: TestResult = {
      name,
      passed,
      assertion,
      actual: actual !== undefined ? String(actual) : undefined,
      expected: expected !== undefined ? String(expected) : undefined,
    };
    this.results.push(result);
    if (!passed) {
      this.failedCases.push(result);
    }
  }

  assertContains(name: string, obj: Record<string, unknown>, keys: string[], assertion: string): void {
    const missing = keys.filter(k => !(k in obj));
    const passed = missing.length === 0;
    this.assert(name, passed, assertion,
      passed ? '所有字段存在' : `缺失字段: ${missing.join(', ')}`,
      `包含字段: ${keys.join(', ')}`);
  }

  assertCloseTo(name: string, actual: number, expected: number, tolerance: number, assertion: string): void {
    const passed = Math.abs(actual - expected) <= tolerance;
    this.assert(name, passed, assertion, actual.toFixed(4), expected.toFixed(4));
  }

  assertGreaterThan(name: string, actual: number, threshold: number, assertion: string): void {
    const passed = actual > threshold;
    this.assert(name, passed, assertion, actual, `> ${threshold}`);
  }

  assertLessThan(name: string, actual: number, threshold: number, assertion: string): void {
    const passed = actual < threshold;
    this.assert(name, passed, assertion, actual, `< ${threshold}`);
  }

  getResults(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
    return {
      results: this.results,
      failedCases: this.failedCases,
      summary: {
        total: this.results.length,
        passed: this.results.filter(r => r.passed).length,
        failed: this.failedCases.length,
      },
    };
  }
}

function runModuleTests(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
  const runner = new TestRunner();

  console.log('\n=== 测试1: 锰簇氧化还原状态模块 ===\n');

  const cluster = new ManganeseCluster();
  runner.assert('初始S态为S1', cluster.getSState() === 'S1',
    '锰簇初始状态应为S1', cluster.getSState(), 'S1');

  runner.assert('初始氧化态为14', cluster.getOverallOxidation() === 14,
    'S1态总氧化态应为14', cluster.getOverallOxidation(), 14);

  runner.assert('初始电子缺陷为1', cluster.getElectronDeficit() === 1,
    'S1态电子缺陷应为1', cluster.getElectronDeficit(), 1);

  runner.assert('结合水分子数为2', cluster.getBoundWater() === 2,
    '初始结合水分子数应为2', cluster.getBoundWater(), 2);

  cluster.advanceState();
  runner.assert('推进后S态为S2', cluster.getSState() === 'S2',
    '从S1推进后应为S2', cluster.getSState(), 'S2');

  runner.assert('S2氧化态为15', cluster.getOverallOxidation() === 15,
    'S2态总氧化态应为15', cluster.getOverallOxidation(), 15);

  runner.assert('暗适应后回到S1', (() => { cluster.darkAdapt(); return cluster.getSState(); })() === 'S1',
    '暗适应后应回到S1', cluster.getSState(), 'S1');

  console.log('\n=== 测试2: S态跃迁动力学模块 ===\n');

  const cluster2 = new ManganeseCluster();
  const transitions = new SStateTransitions(cluster2);
  transitions.setLightIntensity(50);
  transitions.setProtonGradient(50);

  runner.assert('光强设置正确', transitions['lightIntensity'] === 50,
    '光强应设置为50', transitions['lightIntensity'], 50);

  const rate = transitions.calculateTransitionRate();
  runner.assert('转换速率>0', rate > 0,
    '有光时转换速率应>0', rate, '> 0');

  runner.assert('初始转换进度为0', transitions.getTransitionProgress() === 0,
    '初始转换进度应为0', transitions.getTransitionProgress(), 0);

  for (let i = 0; i < 1000; i++) {
    transitions.update(0.016, 1.0);
  }
  runner.assert('转换发生', transitions.getState().totalTransitions > 0,
    '更新后应发生状态转换', transitions.getState().totalTransitions, '> 0');

  console.log('\n=== 测试3: 质子释放动力学模块 ===\n');

  const protonRelease = new ProtonRelease();
  runner.assert('初始质子梯度为50', protonRelease.getProtonGradient() === 50,
    '初始质子梯度应为50', protonRelease.getProtonGradient(), 50);

  const released = protonRelease.releaseProtons(10, 'S2');
  runner.assert('质子释放>0', released > 0,
    '应释放一定量质子', released, '> 0');

  const gradientAfter = protonRelease.getProtonGradient();
  runner.assert('质子梯度增加', gradientAfter > 50,
    '释放质子后梯度应增加', gradientAfter, '> 50');

  const backPressure = protonRelease.getBackPressureFactor();
  runner.assert('反压因子≤1', backPressure <= 1.0,
    '反压因子应≤1.0', backPressure, '≤ 1.0');

  console.log('\n=== 测试4: 电子传递动力学模块 ===\n');

  const electronTransfer = new ElectronTransfer();
  runner.assert('初始电子池为空', electronTransfer.getElectronPool() === 0,
    '初始电子池应为空', electronTransfer.getElectronPool(), 0);

  const extracted = electronTransfer.extractElectrons(5, 'S2');
  runner.assert('电子提取成功', extracted > 0,
    '应成功提取电子', extracted, '> 0');

  runner.assert('电子池非空', electronTransfer.getElectronPool() > 0,
    '提取后电子池应非空', electronTransfer.getElectronPool(), '> 0');

  const quantumEff = electronTransfer.getQuantumEfficiency();
  runner.assert('量子效率>0', quantumEff > 0,
    '量子效率应>0', quantumEff, '> 0');

  for (let i = 0; i < 500; i++) {
    electronTransfer.update(0.016, 50);
  }
  runner.assert('有电子被传递', electronTransfer.getTotalTransferred() > 0,
    '更新后应有电子被传递', electronTransfer.getTotalTransferred(), '> 0');

  console.log('\n=== 测试5: 可逆产物抑制模块 ===\n');

  const inhibition = new ProductInhibition();
  runner.assert('初始抑制因子为1.0', inhibition.getInhibitionFactor() === 1.0,
    '初始抑制因子应为1.0', inhibition.getInhibitionFactor(), 1.0);

  runner.assert('初始未被抑制', !inhibition.isInhibited(),
    '初始状态不应被抑制', inhibition.isInhibited(), 'false');

  inhibition.updateTarget({ protonGradient: 80, electronPool: 0, redoxPotential: 0.8 });
  for (let i = 0; i < 500; i++) {
    inhibition.update(0.016);
  }
  runner.assert('高梯度下产生抑制', inhibition.isInhibited(),
    '质子梯度>70%应产生抑制', inhibition.isInhibited(), 'true');

  runner.assert('抑制因子<1.0', inhibition.getInhibitionFactor() < 1.0,
    '抑制状态下因子应<1.0', inhibition.getInhibitionFactor(), '< 1.0');

  inhibition.updateTarget({ protonGradient: 50, electronPool: 0, redoxPotential: 0.8 });
  const initialFactor = inhibition.getInhibitionFactor();
  for (let i = 0; i < 200; i++) {
    inhibition.update(0.016);
  }
  runner.assert('抑制可逆恢复', inhibition.getInhibitionFactor() > initialFactor,
    '降低梯度后抑制应恢复', `${initialFactor.toFixed(2)} → ${inhibition.getInhibitionFactor().toFixed(2)}`, '因子增加');

  runner.assert('抑制水平正确', ['none', 'mild', 'moderate', 'severe'].includes(inhibition.getInhibitionLevel()),
    '抑制水平应为有效值', inhibition.getInhibitionLevel(), 'none/mild/moderate/severe');

  runner.assert('阈值为70', inhibition.getInhibitionThreshold() === 70,
    '默认抑制阈值应为70', inhibition.getInhibitionThreshold(), 70);

  return runner.getResults();
}

function runIntegratedTests(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
  const runner = new TestRunner();

  console.log('\n=== 测试6: V2引擎集成测试 ===\n');

  const engine = new KokCycleEngineV2();
  const state = engine.getState();

  runner.assert('引擎状态包含S态', 'sState' in state,
    '状态应包含sState字段', 'sState' in state, 'true');
  runner.assert('引擎状态包含氧化态', 'overallOxidation' in state,
    '状态应包含overallOxidation字段', 'overallOxidation' in state, 'true');
  runner.assert('引擎状态包含电子缺陷', 'electronDeficit' in state,
    '状态应包含electronDeficit字段', 'electronDeficit' in state, 'true');
  runner.assert('引擎状态包含量子效率', 'quantumEfficiency' in state,
    '状态应包含quantumEfficiency字段', 'quantumEfficiency' in state, 'true');
  runner.assert('引擎状态包含PMF', 'pmf' in state,
    '状态应包含pmf字段', 'pmf' in state, 'true');

  runner.assert('初始为暗适应', state.isDarkAdapted === true,
    '初始状态应为暗适应', state.isDarkAdapted, 'true');
  runner.assert('初始S态为S1', state.sState === 'S1',
    '初始S态应为S1', state.sState, 'S1');
  runner.assert('初始抑制因子为1.0', state.productInhibitionFactor === 1.0,
    '初始抑制因子应为1.0', state.productInhibitionFactor, 1.0);

  engine.setLightIntensity(0);
  runner.assert('光强=0时暗适应', engine.getState().isDarkAdapted === true,
    '光强=0时应为暗适应', engine.getState().isDarkAdapted, 'true');

  engine.setLightIntensity(50);
  runner.assert('有光时非暗适应', engine.getState().isDarkAdapted === false,
    '有光时不应为暗适应', engine.getState().isDarkAdapted, 'false');

  for (let i = 0; i < 2000; i++) {
    engine.update(0.016);
  }
  const stateAfter = engine.getState();
  runner.assert('光照下产生氧气', stateAfter.totalOxygen > 0,
    '光照下应产生氧气', stateAfter.totalOxygen, '> 0');
  runner.assert('光照下完成循环', stateAfter.cyclesCompleted > 0,
    '光照下应完成循环', stateAfter.cyclesCompleted, '> 0');
  runner.assert('S态分布被记录', Object.values(stateAfter.sStateDistribution).reduce((a, b) => a + b, 0) > 1,
    '应记录S态分布', Object.values(stateAfter.sStateDistribution).reduce((a, b) => a + b, 0), '> 1');

  engine.setProtonGradient(85);
  for (let i = 0; i < 500; i++) {
    engine.update(0.016);
  }
  const stateHighGradient = engine.getState();
  runner.assert('高梯度下产生抑制', stateHighGradient.productInhibitionFactor < 1.0,
    '高质子梯度应产生抑制', stateHighGradient.productInhibitionFactor.toFixed(2), '< 1.0');

  engine.setProtonGradient(40);
  const factorBefore = engine.getState().productInhibitionFactor;
  for (let i = 0; i < 1000; i++) {
    engine.update(0.016);
  }
  const factorAfter = engine.getState().productInhibitionFactor;
  runner.assert('抑制可逆恢复', factorAfter > factorBefore,
    '降低梯度后抑制应恢复', `${factorBefore.toFixed(2)} → ${factorAfter.toFixed(2)}`, '因子增加');

  const modules = engine.getModules();
  runner.assert('包含锰簇模块', 'manganeseCluster' in modules,
    '应包含锰簇模块', 'manganeseCluster' in modules, 'true');
  runner.assert('包含跃迁模块', 'sStateTransitions' in modules,
    '应包含跃迁模块', 'sStateTransitions' in modules, 'true');
  runner.assert('包含质子模块', 'protonRelease' in modules,
    '应包含质子模块', 'protonRelease' in modules, 'true');
  runner.assert('包含电子模块', 'electronTransfer' in modules,
    '应包含电子模块', 'electronTransfer' in modules, 'true');
  runner.assert('包含抑制模块', 'productInhibition' in modules,
    '应包含抑制模块', 'productInhibition' in modules, 'true');

  engine.reset();
  const resetState = engine.getState();
  runner.assert('重置后S态为S1', resetState.sState === 'S1',
    '重置后S态应为S1', resetState.sState, 'S1');
  runner.assert('重置后总氧为0', resetState.totalOxygen === 0,
    '重置后总氧应为0', resetState.totalOxygen, 0);
  runner.assert('重置后抑制因子为1.0', resetState.productInhibitionFactor === 1.0,
    '重置后抑制因子应为1.0', resetState.productInhibitionFactor, 1.0);

  const events = engine.getEventHistory();
  runner.assert('事件历史存在', Array.isArray(events),
    '事件历史应为数组', Array.isArray(events), 'true');

  return runner.getResults();
}

function runDarkAdaptationTests(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
  const runner = new TestRunner();

  console.log('\n=== 测试7: 暗适应与基线归零 ===\n');

  const engine = new KokCycleEngineV2();
  
  engine.setLightIntensity(70);
  for (let i = 0; i < 3000; i++) {
    engine.update(0.016);
  }
  runner.assert('光照下S态转换', engine.getState().sState !== 'S1',
    '光照下S态应转换', engine.getState().sState, '≠ S1');

  engine.setLightIntensity(0);
  for (let i = 0; i < 100; i++) {
    engine.update(0.016);
  }
  const darkState = engine.getState();
  runner.assert('暗适应后S态为S1', darkState.sState === 'S1',
    '暗适应后S态应为S1', darkState.sState, 'S1');
  runner.assert('暗适应后氧速率为0', darkState.oxygenRate === 0,
    '暗适应后氧速率应为0', darkState.oxygenRate, 0);
  runner.assert('暗适应后isDarkAdapted为true', darkState.isDarkAdapted === true,
    '暗适应后isDarkAdapted应为true', darkState.isDarkAdapted, 'true');

  runner.assert('暗适应后放氧速率为0', darkState.oxygenRate === 0,
    '暗适应后放氧速率应严格为0', darkState.oxygenRate, 0);

  return runner.getResults();
}

function printTestReport(name: string, data: { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } }): void {
  console.log(`\n========== ${name} 测试报告 ==========`);
  console.log(`总计: ${data.summary.total} | 通过: ${data.summary.passed} | 失败: ${data.summary.failed}`);

  if (data.failedCases.length > 0) {
    console.log('\n--- 失败用例明细 ---');
    data.failedCases.forEach((case_, i) => {
      console.log(`\n${i + 1}. ${case_.name}`);
      console.log(`   断言: ${case_.assertion}`);
      if (case_.actual !== undefined) {
        console.log(`   实际值: ${case_.actual}`);
      }
      if (case_.expected !== undefined) {
        console.log(`   期望值: ${case_.expected}`);
      }
    });
  }

  console.log('\n--- 所有断言 ---');
  data.results.forEach((r, i) => {
    const status = r.passed ? '✓ PASS' : '✗ FAIL';
    const statusColor = r.passed ? '\x1b[32m' : '\x1b[31m';
    console.log(`${statusColor}${status}\x1b[0m ${i + 1}. ${r.name}`);
    console.log(`   ${r.assertion}`);
  });
}

function main(): void {
  console.log('\n' + '='.repeat(60));
  console.log('  Kok循环V2模块化引擎 综合测试套件');
  console.log('='.repeat(60));

  const test1Results = runModuleTests();
  const test2Results = runIntegratedTests();
  const test3Results = runDarkAdaptationTests();

  printTestReport('测试1-5: 独立模块测试', test1Results);
  printTestReport('测试6: 集成引擎测试', test2Results);
  printTestReport('测试7: 暗适应测试', test3Results);

  const totalTests = test1Results.summary.total + test2Results.summary.total + test3Results.summary.total;
  const totalPassed = test1Results.summary.passed + test2Results.summary.passed + test3Results.summary.passed;
  const totalFailed = test1Results.summary.failed + test2Results.summary.failed + test3Results.summary.failed;

  console.log('\n' + '='.repeat(60));
  console.log('  总体测试结果');
  console.log('='.repeat(60));
  console.log(`总测试数: ${totalTests}`);
  console.log(`\x1b[32m通过: ${totalPassed}\x1b[0m`);
  console.log(`\x1b[31m失败: ${totalFailed}\x1b[0m`);
  console.log(`通过率: ${((totalPassed / totalTests) * 100).toFixed(1)}%`);
  console.log('='.repeat(60));

  if (totalFailed > 0) {
    console.log('\n\x1b[33m⚠️  存在失败测试用例，建议检查相关代码\x1b[0m');
    process.exit(1);
  } else {
    console.log('\n\x1b[32m✓ 所有测试通过！模块化重构成功！\x1b[0m');
    process.exit(0);
  }
}

main();
