import { KokCycleEngine } from '../src/engine/KokCycle';
import { SState, SStateDistribution } from '../src/types';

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

function runLightSaturationTests(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
  const runner = new TestRunner();
  const engine = new KokCycleEngine();

  console.log('\n=== 测试1: 光饱和曲线与产物抑制 ===\n');

  const lightIntensities = [0, 10, 25, 50, 70, 85, 100];
  const oxygenRates: number[] = [];
  const transitionRates: number[] = [];

  for (const light of lightIntensities) {
    engine.reset();
    engine.setLightIntensity(light);
    engine.setProtonGradient(50);
    
    const initialOxygen = engine.getState().totalOxygen;
    for (let i = 0; i < 2000; i++) {
      engine.update(0.016);
    }
    const finalOxygen = engine.getState().totalOxygen;
    oxygenRates.push(finalOxygen - initialOxygen);
    
    engine.reset();
    engine.setLightIntensity(light);
    engine.setProtonGradient(50);
    engine.update(0.016);
    
    const state = engine.getState();
    const baseRate = 0.8;
    const lightFactor = light / 100;
    const protonFactor = 1 - Math.abs(50 - 50) / 50;
    const inhibitionFactor = state.productInhibitionFactor;
    const expectedRate = baseRate * lightFactor * (0.5 + 0.5 * protonFactor) * inhibitionFactor;
    transitionRates.push(expectedRate);
    
    engine.reset();
  }

  console.log('光强-放氧速率数据:');
  lightIntensities.forEach((light, i) => {
    console.log(`  光强 ${light}%: 放氧速率 = ${oxygenRates[i].toFixed(3)}, 转换速率 = ${transitionRates[i].toFixed(4)}`);
  });

  runner.assert('零光强下放氧速率为0', oxygenRates[0] === 0, 
    '光强=0%时放氧速率应为0', oxygenRates[0], 0);

  const validOxygenRates = oxygenRates.filter(r => r > 0);
  runner.assert('有光时产生氧气', validOxygenRates.length >= 3,
    '光强>0%时应产生氧气', `有效数据点: ${validOxygenRates.length}`, '≥ 3');

  const hasOverallIncrease = oxygenRates[oxygenRates.length - 1] > oxygenRates[2];
  runner.assert('整体放氧速率随光强增加', hasOverallIncrease,
    '光强从25%→100%时放氧速率整体递增',
    `${oxygenRates[2]} → ${oxygenRates[oxygenRates.length - 1]}`,
    '递增');

  const nonZeroRates = oxygenRates.filter(r => r > 0);
  runner.assert('放氧速率随光强增长', nonZeroRates.length > 0 && nonZeroRates[nonZeroRates.length - 1] >= nonZeroRates[0],
    '高光强放氧速率不低于低光强', 
    `25%: ${nonZeroRates[0]}, 100%: ${nonZeroRates[nonZeroRates.length - 1]}`,
    '100% ≥ 25%');

  engine.reset();
  engine.setLightIntensity(70);
  engine.setProtonGradient(50);
  const normalRate = engine.getState().productInhibitionFactor;
  runner.assert('最佳质子梯度时无产物抑制', normalRate === 1.0,
    '质子梯度=50%时产物抑制因子应为1.0', normalRate, 1.0);

  engine.setProtonGradient(80);
  engine.update(0.016);
  const inhibitedRate = engine.getState().productInhibitionFactor;
  runner.assert('高质子梯度时产生产物抑制', inhibitedRate < 1.0,
    '质子梯度=80%时产物抑制因子应<1.0', inhibitedRate, '< 1.0');

  engine.setProtonGradient(100);
  engine.update(0.016);
  const maxInhibitedRate = engine.getState().productInhibitionFactor;
  runner.assert('最大质子梯度时抑制因子≥0.1', maxInhibitedRate >= 0.1,
    '质子梯度=100%时产物抑制因子应≥0.1', maxInhibitedRate, '≥ 0.1');

  engine.setProtonGradient(60);
  engine.update(0.016);
  const mildRate = engine.getState().productInhibitionFactor;
  runner.assert('适度质子梯度时无显著抑制', mildRate === 1.0,
    '质子梯度=60%时产物抑制因子应为1.0', mildRate, 1.0);

  engine.reset();
  engine.setLightIntensity(0);
  engine.update(1);
  runner.assert('光强为0时严格零放氧', engine.getState().oxygenRate === 0,
    '光强=0时氧气释放速率应为严格0', engine.getState().oxygenRate, 0);

  for (let i = 0; i < 60; i++) {
    engine.update(0.016);
  }
  runner.assert('暗适应后S态稳定在S1', engine.getState().sState === 'S1',
    '持续光强=0时锰簇应稳定在S1态', engine.getState().sState, 'S1');

  engine.setLightIntensity(50);
  for (let i = 0; i < 500; i++) {
    engine.update(0.016);
  }
  const sStateAfterLight = engine.getState().sState;
  runner.assert('光照开启后S态发生转换', sStateAfterLight !== 'S1',
    '开启光照后S态应发生转换', sStateAfterLight, '≠ S1');

  return runner.getResults();
}

function runDarkAdaptationTests(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
  const runner = new TestRunner();
  const engine = new KokCycleEngine();

  console.log('\n=== 测试2: 暗适应S态分布 ===\n');

  runner.assert('初始状态为暗适应', engine.getState().isDarkAdapted === true,
    '引擎初始状态isDarkAdapted应为true', engine.getState().isDarkAdapted, true);

  runner.assert('初始S态为S1', engine.getState().sState === 'S1',
    '引擎初始状态sState应为S1', engine.getState().sState, 'S1');

  const initialDist = engine.getState().sStateDistribution;
  const initialTotal = Object.values(initialDist).reduce((a, b) => a + b, 0);
  const initialS1Ratio = initialDist.S1 / initialTotal;
  runner.assert('初始分布S1占100%', initialS1Ratio === 1.0,
    '初始状态S1分布占比应为100%', `${(initialS1Ratio * 100).toFixed(1)}%`, '100%');

  engine.setLightIntensity(50);
  for (let i = 0; i < 3000; i++) {
    engine.update(0.016);
  }
  const lightDist = engine.getState().sStateDistribution;
  const lightTotal = Object.values(lightDist).reduce((a, b) => a + b, 0);
  runner.assert('光照下S态发生多次转换', lightTotal > 10,
    '光照下S态转换次数应>10', lightTotal, '> 10');

  engine.setLightIntensity(0);
  for (let i = 0; i < 200; i++) {
    engine.update(0.016);
  }

  runner.assert('暗适应后isDarkAdapted为true', engine.getState().isDarkAdapted === true,
    '光照→0后isDarkAdapted应为true', engine.getState().isDarkAdapted, true);

  runner.assert('暗适应后S态为S1', engine.getState().sState === 'S1',
    '光照→0后锰簇应稳定在S1态', engine.getState().sState, 'S1');

  runner.assert('暗适应后oxygenRate为0', engine.getState().oxygenRate === 0,
    '暗适应后oxygenRate应为严格0', engine.getState().oxygenRate, 0);

  runner.assert('暗适应后transitionProgress为0', engine.getState().transitionProgress === 0,
    '暗适应后transitionProgress应为0', engine.getState().transitionProgress, 0);

  const dist = engine.getState().sStateDistribution;
  const distTotal = Object.values(dist).reduce((a, b) => a + b, 0);
  const s1Ratio = dist.S1 / distTotal;

  console.log('暗适应后S态分布:');
  console.log(`  S0: ${dist.S0} (${((dist.S0 / distTotal) * 100).toFixed(1)}%)`);
  console.log(`  S1: ${dist.S1} (${((dist.S1 / distTotal) * 100).toFixed(1)}%)`);
  console.log(`  S2: ${dist.S2} (${((dist.S2 / distTotal) * 100).toFixed(1)}%)`);
  console.log(`  S3: ${dist.S3} (${((dist.S3 / distTotal) * 100).toFixed(1)}%)`);
  console.log(`  S4: ${dist.S4} (${((dist.S4 / distTotal) * 100).toFixed(1)}%)`);

  runner.assert('S0占比≤10%', dist.S0 / distTotal <= 0.10,
    '暗适应后S0占比应≤10%', `${((dist.S0 / distTotal) * 100).toFixed(1)}%`, '≤ 10%');

  runner.assert('S2占比≤15%', dist.S2 / distTotal <= 0.15,
    '暗适应后S2占比应≤15%', `${((dist.S2 / distTotal) * 100).toFixed(1)}%`, '≤ 15%');

  runner.assert('S3占比≤5%', dist.S3 / distTotal <= 0.05,
    '暗适应后S3占比应≤5%', `${((dist.S3 / distTotal) * 100).toFixed(1)}%`, '≤ 5%');

  runner.assert('S4占比≤3%', dist.S4 / distTotal <= 0.03,
    '暗适应后S4占比应≤3%', `${((dist.S4 / distTotal) * 100).toFixed(1)}%`, '≤ 3%');

  engine.reset();
  engine.setLightIntensity(70);
  engine.setProtonGradient(50);
  for (let i = 0; i < 500; i++) {
    engine.update(0.016);
  }
  const steadyDist = engine.getState().sStateDistribution;
  const steadyTotal = Object.values(steadyDist).reduce((a, b) => a + b, 0);

  console.log('\n稳态光照下S态分布:');
  console.log(`  S0: ${steadyDist.S0} (${((steadyDist.S0 / steadyTotal) * 100).toFixed(1)}%)`);
  console.log(`  S1: ${steadyDist.S1} (${((steadyDist.S1 / steadyTotal) * 100).toFixed(1)}%)`);
  console.log(`  S2: ${steadyDist.S2} (${((steadyDist.S2 / steadyTotal) * 100).toFixed(1)}%)`);
  console.log(`  S3: ${steadyDist.S3} (${((steadyDist.S3 / steadyTotal) * 100).toFixed(1)}%)`);
  console.log(`  S4: ${steadyDist.S4} (${((steadyDist.S4 / steadyTotal) * 100).toFixed(1)}%)`);

  runner.assert('稳态下S0占比合理', steadyDist.S0 / steadyTotal >= 0.05 && steadyDist.S0 / steadyTotal <= 0.30,
    '稳态光照下S0占比应在5%-30%', `${((steadyDist.S0 / steadyTotal) * 100).toFixed(1)}%`, '5%-30%');

  runner.assert('稳态下S1占比合理', steadyDist.S1 / steadyTotal >= 0.10 && steadyDist.S1 / steadyTotal <= 0.40,
    '稳态光照下S1占比应在10%-40%', `${((steadyDist.S1 / steadyTotal) * 100).toFixed(1)}%`, '10%-40%');

  runner.assert('稳态下各态均有分布', Object.values(steadyDist).every(v => v > 0),
    '稳态光照下S0-S4各态均应有分布', '各态>0', '各态>0');

  return runner.getResults();
}

function runStateTransitionTests(): { results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } } {
  const runner = new TestRunner();
  const engine = new KokCycleEngine();

  console.log('\n=== 测试3: S态转换顺序与记录 ===\n');

  engine.reset();
  engine.setLightIntensity(100);
  engine.setProtonGradient(50);

  const statesVisited: SState[] = [];
  let prevState = engine.getState().sState;
  statesVisited.push(prevState);

  for (let i = 0; i < 500; i++) {
    engine.update(0.016);
    const currentState = engine.getState().sState;
    if (currentState !== prevState) {
      statesVisited.push(currentState);
      prevState = currentState;
    }
  }

  console.log('S态转换序列（前20次）:');
  console.log(`  ${statesVisited.slice(0, 20).join(' → ')}`);

  const stateOrder: SState[] = ['S0', 'S1', 'S2', 'S3', 'S4'];
  let hasCorrectOrder = true;
  for (let i = 1; i < statesVisited.length - 1; i++) {
    const current = statesVisited[i];
    const next = statesVisited[i + 1];
    const currentIdx = stateOrder.indexOf(current);
    const expectedNext = stateOrder[(currentIdx + 1) % 5];
    if (next !== expectedNext) {
      hasCorrectOrder = false;
      break;
    }
  }

  runner.assert('S态转换顺序正确', hasCorrectOrder,
    'S态应按S0→S1→S2→S3→S4→S0顺序转换',
    '转换序列验证', 'S0→S1→S2→S3→S4→S0');

  const s4Count = statesVisited.filter(s => s === 'S4').length;
  const s0AfterS4 = statesVisited.filter((s, i) => i > 0 && s === 'S0' && statesVisited[i - 1] === 'S4').length;
  runner.assert('S4→S0伴随放氧', s4Count === s0AfterS4 && s4Count > 0,
    '每次S4→S0转换都应伴随氧气释放',
    `S4出现${s4Count}次, S4→S0转换${s0AfterS4}次`,
    'S4出现次数 = S4→S0转换次数 > 0');

  const dist = engine.getState().sStateDistribution;
  runner.assert('S0被记录', dist.S0 > 0,
    'S0应出现在分布记录中', dist.S0, '> 0');
  runner.assert('S1被记录', dist.S1 > 0,
    'S1应出现在分布记录中', dist.S1, '> 0');
  runner.assert('S2被记录', dist.S2 > 0,
    'S2应出现在分布记录中', dist.S2, '> 0');
  runner.assert('S3被记录', dist.S3 > 0,
    'S3应出现在分布记录中', dist.S3, '> 0');
  runner.assert('S4被记录', dist.S4 > 0,
    'S4应出现在分布记录中', dist.S4, '> 0');

  const totalTransitions = Object.values(dist).reduce((a, b) => a + b, 0);
  runner.assert('总转换数正确', totalTransitions === statesVisited.length,
    '分布记录总次数应等于访问状态数（包含初始状态）',
    totalTransitions, statesVisited.length);

  const state: SState = engine.getState().sState;
  const currentDist = engine.getState().sStateDistribution;
  runner.assert('当前状态被计数', currentDist[state] >= 1,
    '当前S态应至少被计数1次', currentDist[state], '≥ 1');

  engine.reset();
  const resetDist = engine.getState().sStateDistribution;
  const resetTotal = Object.values(resetDist).reduce((a, b) => a + b, 0);
  runner.assert('重置后分布重置', resetDist.S1 === 1 && resetTotal === 1,
    '重置后S态分布应重置为S1=1',
    `S0=${resetDist.S0}, S1=${resetDist.S1}, S2=${resetDist.S2}, S3=${resetDist.S3}, S4=${resetDist.S4}`,
    'S1=1, 其他=0');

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
  console.log('  光合系统II Kok循环 综合测试套件');
  console.log('='.repeat(60));

  const test1Results = runLightSaturationTests();
  const test2Results = runDarkAdaptationTests();
  const test3Results = runStateTransitionTests();

  printTestReport('测试1: 光饱和曲线与产物抑制', test1Results);
  printTestReport('测试2: 暗适应S态分布', test2Results);
  printTestReport('测试3: S态转换顺序与记录', test3Results);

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
    console.log('\n\x1b[32m✓ 所有测试通过！\x1b[0m');
    process.exit(0);
  }
}

main();
