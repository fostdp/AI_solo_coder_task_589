import http from 'http';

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

function httpRequest(options: http.RequestOptions, data?: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode || 0, body }));
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runAPITests(): Promise<{ results: TestResult[]; failedCases: TestResult[]; summary: { total: number; passed: number; failed: number } }> {
  const runner = new TestRunner();

  console.log('\n=== 测试4: 后端API催化循环记录 ===\n');

  const baseOptions: http.RequestOptions = {
    hostname: 'localhost',
    port: 3001,
    headers: { 'Content-Type': 'application/json' },
  };

  try {
    const getResponse = await httpRequest({ ...baseOptions, path: '/api/records', method: 'GET' });
    runner.assert('GET /api/records 返回200', getResponse.statusCode === 200,
      '获取记录列表应返回200状态码', getResponse.statusCode, 200);

    const records = JSON.parse(getResponse.body);
    runner.assert('响应为数组', Array.isArray(records),
      '记录列表应为数组', Array.isArray(records), 'true');

    const testRecord = {
      timestamp: Date.now(),
      lightIntensity: 65,
      protonGradient: 55,
      cyclesCompleted: 25,
      totalOxygen: 45.5,
      efficiency: 0.82,
      finalScore: 2850,
      sStateDistribution: { S0: 12, S1: 35, S2: 28, S3: 18, S4: 7 },
      avgProductInhibition: 0.95,
    };

    const postResponse = await httpRequest(
      { ...baseOptions, path: '/api/records', method: 'POST' },
      JSON.stringify(testRecord)
    );
    runner.assert('POST /api/records 返回201', postResponse.statusCode === 201,
      '创建记录应返回201状态码', postResponse.statusCode, 201);

    const postResult = JSON.parse(postResponse.body);
    runner.assert('创建记录包含ID', 'id' in postResult,
      '创建的记录应包含id字段', 'id' in postResult, 'true');

    const newId = postResult.id;
    const getByIdResponse = await httpRequest({ ...baseOptions, path: `/api/records/${newId}`, method: 'GET' });
    const createdRecord = JSON.parse(getByIdResponse.body);

    runner.assertContains('记录包含S态分布字段', createdRecord,
      ['sStateDistribution'], '记录应包含sStateDistribution字段');

    if (createdRecord.sStateDistribution) {
      runner.assertContains('S态分布包含各态', createdRecord.sStateDistribution,
        ['S0', 'S1', 'S2', 'S3', 'S4'],
        'sStateDistribution应包含S0-S4所有状态');
    }

    runner.assert('记录包含平均产物抑制', 'avgProductInhibition' in createdRecord,
      '记录应包含avgProductInhibition字段', 'avgProductInhibition' in createdRecord, 'true');

    const sStateDist = createdRecord.sStateDistribution;
    const totalTransitions = sStateDist.S0 + sStateDist.S1 + sStateDist.S2 + sStateDist.S3 + sStateDist.S4;
    runner.assert('S态分布数值合理', totalTransitions > 0,
      'S态分布总转换次数应>0', totalTransitions, '> 0');

    const s0Ratio = sStateDist.S0 / totalTransitions;
    const s1Ratio = sStateDist.S1 / totalTransitions;
    const s2Ratio = sStateDist.S2 / totalTransitions;
    const s3Ratio = sStateDist.S3 / totalTransitions;
    const s4Ratio = sStateDist.S4 / totalTransitions;

    console.log('记录中S态分布比例:');
    console.log(`  S0: ${(s0Ratio * 100).toFixed(1)}%`);
    console.log(`  S1: ${(s1Ratio * 100).toFixed(1)}%`);
    console.log(`  S2: ${(s2Ratio * 100).toFixed(1)}%`);
    console.log(`  S3: ${(s3Ratio * 100).toFixed(1)}%`);
    console.log(`  S4: ${(s4Ratio * 100).toFixed(1)}%`);

    runner.assert('S0比例合理', s0Ratio >= 0 && s0Ratio <= 0.35,
      'S0比例应在0-35%范围内', `${(s0Ratio * 100).toFixed(1)}%`, '0-35%');

    runner.assert('S1比例合理', s1Ratio >= 0.15 && s1Ratio <= 0.45,
      'S1比例应在15-45%范围内', `${(s1Ratio * 100).toFixed(1)}%`, '15-45%');

    runner.assert('S4比例最低', s4Ratio <= 0.15,
      'S4比例应≤15%（瞬时态）', `${(s4Ratio * 100).toFixed(1)}%`, '≤ 15%');

    const newGetResponse = await httpRequest({ ...baseOptions, path: '/api/records', method: 'GET' });
    const newRecords = JSON.parse(newGetResponse.body);
    runner.assert('记录列表增长', newRecords.length >= records.length + 1,
      '创建后记录列表应增长', `${records.length} → ${newRecords.length}`, `≥ ${records.length + 1}`);

    const latestRecord = newRecords[newRecords.length - 1];
    runner.assert('最新记录包含S态分布', 'sStateDistribution' in latestRecord,
      '列表中最新记录应包含sStateDistribution', 'sStateDistribution' in latestRecord, 'true');

    if ('sStateDistribution' in latestRecord) {
      const dist = latestRecord.sStateDistribution as Record<string, number>;
      runner.assert('列表记录S态分布完整',
        'S0' in dist && 'S1' in dist && 'S2' in dist && 'S3' in dist && 'S4' in dist,
        '列表中记录的S态分布应包含所有状态', '完整', 'S0-S4');
    }

    runner.assert('列表记录包含产物抑制', 'avgProductInhibition' in latestRecord,
      '列表中记录应包含avgProductInhibition', 'avgProductInhibition' in latestRecord, 'true');

    const inhibitionValue = latestRecord.avgProductInhibition;
    runner.assert('产物抑制值合理', inhibitionValue >= 0.1 && inhibitionValue <= 1.0,
      'avgProductInhibition应在0.1-1.0范围内', inhibitionValue, '0.1-1.0');

    const totalRatio = s0Ratio + s1Ratio + s2Ratio + s3Ratio + s4Ratio;
    runner.assert('分布比例之和为100%', Math.abs(totalRatio - 1.0) < 0.01,
      'S态分布比例之和应为100%', `${(totalRatio * 100).toFixed(2)}%`, '100%');

    if (newRecords.length > 0) {
      const firstRecord = newRecords[0];
      const getByIdResponse = await httpRequest({ ...baseOptions, path: `/api/records/${firstRecord.id}`, method: 'GET' });
      runner.assert('GET /api/records/:id 返回200', getByIdResponse.statusCode === 200,
        '获取单条记录应返回200', getByIdResponse.statusCode, 200);

      if (getByIdResponse.statusCode === 200) {
        const singleRecord = JSON.parse(getByIdResponse.body);
        runner.assert('单条记录包含S态分布', 'sStateDistribution' in singleRecord,
          '单条记录应包含sStateDistribution', 'sStateDistribution' in singleRecord, 'true');
        runner.assert('单条记录包含产物抑制', 'avgProductInhibition' in singleRecord,
          '单条记录应包含avgProductInhibition', 'avgProductInhibition' in singleRecord, 'true');
      }
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('API测试错误:', errorMsg);
    runner.assert('API连接失败', false, 'API服务应可访问', errorMsg, '连接成功');
  }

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

async function main(): Promise<void> {
  console.log('\n' + '='.repeat(60));
  console.log('  后端API 催化循环记录 测试套件');
  console.log('='.repeat(60));

  const testResults = await runAPITests();
  printTestReport('测试4: 后端API催化循环记录', testResults);

  console.log('\n' + '='.repeat(60));
  console.log('  总体测试结果');
  console.log('='.repeat(60));
  console.log(`总测试数: ${testResults.summary.total}`);
  console.log(`\x1b[32m通过: ${testResults.summary.passed}\x1b[0m`);
  console.log(`\x1b[31m失败: ${testResults.summary.failed}\x1b[0m`);
  console.log(`通过率: ${((testResults.summary.passed / testResults.summary.total) * 100).toFixed(1)}%`);
  console.log('='.repeat(60));

  if (testResults.summary.failed > 0) {
    console.log('\n\x1b[33m⚠️  存在失败测试用例，建议检查相关代码\x1b[0m');
    process.exit(1);
  } else {
    console.log('\n\x1b[32m✓ 所有测试通过！\x1b[0m');
    process.exit(0);
  }
}

main();
