/**
 * 仪表盘可视化（Chart.js）
 */
(function () {
    'use strict';

    const SMS = window.__SMS__;
    const { $, state, escapeHtml, getInitial, toast } = SMS;

    let chartSubjectAvg, chartLevelDist, chartTrend, chartClassRank;

    function destroyAll() {
        [chartSubjectAvg, chartLevelDist, chartTrend, chartClassRank].forEach(c => { try { c && c.destroy(); } catch (e) {} });
    }

    function commonOptions() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: isDark ? '#cbd5e1' : '#475569', font: { size: 12 } }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.92)',
                    padding: 10, cornerRadius: 8,
                    titleFont: { size: 13, weight: '600' },
                    bodyFont: { size: 12 },
                }
            },
            scales: {
                x: { ticks: { color: isDark ? '#94a3b8' : '#64748b', font: { size: 11 } }, grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' } },
                y: { ticks: { color: isDark ? '#94a3b8' : '#64748b', font: { size: 11 } }, grid: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }, beginAtZero: true }
            }
        };
    }

    async function load() {
        try {
            SMS.showLoading(true);
            const data = await API.get('/analytics/dashboard');

            // 顶部统计
            $('dashTotal').textContent = data.base.totalStudents;
            $('dashAvg').textContent = data.base.avgRate + '%';
            $('dashMax').textContent = data.base.maxTotal;
            $('dashScoreCount').textContent = data.base.scoreCount;

            destroyAll();

            // 各科平均分（柱状）
            const subjLabels = data.subjectAvg.map(s => s.name);
            const subjMax = data.subjectAvg.map(s => s.maxScore);
            const subjAvg = data.subjectAvg.map(s => s.avg);
            chartSubjectAvg = new Chart($('chartSubjectAvg'), {
                type: 'bar',
                data: {
                    labels: subjLabels,
                    datasets: [
                        { label: '满分', data: subjMax, backgroundColor: 'rgba(148,163,184,0.25)', borderRadius: 4, barPercentage: 0.8 },
                        { label: '平均分', data: subjAvg, backgroundColor: 'rgba(99, 102, 241, 0.85)', borderRadius: 4, barPercentage: 0.8 }
                    ]
                },
                options: commonOptions()
            });

            // 等级分布（饼图）
            const lvLabels = data.levelDistribution.map(l => `${l.name} (${l.min}-${l.max}%)`);
            const lvCount = data.levelDistribution.map(l => l.count);
            const lvColors = data.levelDistribution.map(l => l.color);
            chartLevelDist = new Chart($('chartLevelDist'), {
                type: 'doughnut',
                data: {
                    labels: lvLabels,
                    datasets: [{ data: lvCount, backgroundColor: lvColors, borderColor: '#fff', borderWidth: 2 }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'right', labels: { color: '#475569', font: { size: 12 }, padding: 12 } },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => {
                                    const total = ctx.dataset.data.reduce((a, b) => a + b, 0) || 1;
                                    const pct = (ctx.parsed / total * 100).toFixed(1);
                                    return `${ctx.label}: ${ctx.parsed} 人 (${pct}%)`;
                                }
                            }
                        }
                    },
                    cutout: '60%'
                }
            });

            // 趋势（折线）
            if (data.passRateTrend && data.passRateTrend.length && $('chartTrend')) {
                chartTrend = new Chart($('chartTrend'), {
                    type: 'line',
                    data: {
                        labels: data.passRateTrend.map(t => t.examName),
                        datasets: [
                            { label: '及格率(%)', data: data.passRateTrend.map(t => t.passRate), borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.15)', tension: 0.3, fill: true, pointRadius: 5, pointBackgroundColor: '#10b981' },
                            { label: '平均得分率(%)', data: data.passRateTrend.map(t => t.avgRate), borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.15)', tension: 0.3, fill: true, pointRadius: 5, pointBackgroundColor: '#6366f1' }
                        ]
                    },
                    options: { ...commonOptions(), scales: { ...commonOptions().scales, y: { ...commonOptions().scales.y, max: 100 } } }
                });
            }

            // 班级排名（横向柱状）
            if (data.classRank && data.classRank.length && $('chartClassRank')) {
                chartClassRank = new Chart($('chartClassRank'), {
                    type: 'bar',
                    data: {
                        labels: data.classRank.map(c => c.className),
                        datasets: [{
                            label: '平均得分率(%)',
                            data: data.classRank.map(c => c.avgRate),
                            backgroundColor: data.classRank.map((c, i) => {
                                const colors = ['#fbbf24', '#cbd5e1', '#fb923c'];
                                return i < 3 ? colors[i] : '#6366f1';
                            }),
                            borderRadius: 6,
                        }]
                    },
                    options: {
                        indexAxis: 'y',
                        responsive: true, maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(0,0,0,0.04)' }, max: 100 },
                            y: { ticks: { color: '#64748b', font: { size: 11 } }, grid: { display: false } }
                        }
                    }
                });
            }

            // TOP10
            const tbody = $('topTbody');
            if (!data.top10 || !data.top10.length) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-tertiary);padding:40px">暂无数据</td></tr>';
            } else {
                tbody.innerHTML = data.top10.map((r, idx) => {
                    const rankCls = idx < 3 ? `rank-${idx + 1}` : '';
                    const lv = state.config.levels.find(l => l.name === r.level);
                    const lvHtml = lv ? `<span class="level-badge" style="background:${escapeHtml(lv.color)}">${escapeHtml(r.level)}</span>` : '-';
                    return `<tr>
                        <td><span class="rank-badge ${rankCls}">${idx + 1}</span></td>
                        <td><span class="student-no">${escapeHtml(r.studentNo)}</span></td>
                        <td>${escapeHtml(r.name)}</td>
                        <td><span class="tag tag-class">${escapeHtml(r.className)}</span></td>
                        <td><span class="score-cell score-total">${r.total}</span></td>
                        <td>${r.rate}%</td>
                        <td>${lvHtml}</td>
                    </tr>`;
                }).join('');
            }
        } catch (e) {
            toast('仪表盘加载失败: ' + e.message, 'error');
        } finally { SMS.showLoading(false); }
    }

    window.Dashboard = { load };
})();
