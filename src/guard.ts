/**
 * 信任栅栏判定（fail-closed）。
 *
 * 早先的实现是：`connection` 服务缺失时直接放行 —— 在「注册了 webServer 但没注册
 * connection」的组合里，`POST /term-lens/explain` 会变成匿名可调用的计费入口，
 * `GET /term-lens/config` 会泄露运行时配置。现在把判定抽成纯函数：
 *
 * - 没有 `connection` → 503（拒绝）。缺失信任栅栏是部署错误，不是「无需认证」。
 * - `requestRejection` 抛错 → 403（拒绝）。
 * - 返回状态码 → 拒绝；返回 undefined → 放行。
 *
 * 抽成独立模块的另一个理由：Host 侧只要 import 了 schemastery 就无法在离线
 * 单测里加载，而这条判定必须能被单测直接覆盖。
 */

/** `ctx.connection` 的最小投影。 */
export interface TrustFenceLike {
  requestRejection(request: unknown): number | undefined
}

/** 判定结果：拒绝时带状态码。 */
export interface FenceDecision {
  reject: boolean
  status?: number
}

/**
 * 决定一个请求是否被信任栅栏拒绝。
 *
 * @param connection - 组合里的 connection 服务；缺失即视为部署错误。
 * @param request - 传给 `requestRejection` 的原始请求。
 * @returns `{ reject: true, status }` 表示已拒绝；`{ reject: false }` 表示可以继续。
 */
export function decideFence(connection: TrustFenceLike | undefined, request: unknown): FenceDecision {
  if (!connection || typeof connection.requestRejection !== 'function') {
    // fail closed：宁可 503，也不要在没有鉴权层的情况下暴露计费路由。
    return { reject: true, status: 503 }
  }
  let status: number | undefined
  try {
    status = connection.requestRejection(request)
  } catch {
    return { reject: true, status: 403 }
  }
  if (status === undefined || status === null) return { reject: false }
  return { reject: true, status: typeof status === 'number' ? status : 403 }
}
