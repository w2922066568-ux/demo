// The same dimensional data drives the hit plane, the camera and the renderer.
export const ITEMS = [
  {name:'光阑',code:'IRIS',guide:['拨动外圈','按中心急停'],meter:'光圈',sliders:['卡点力度','滑行惯性'],twist:0,plane:.372,pitch:.59,focus:.194,zoom:1},
  {name:'磁吸推牌',code:'SHIFT',guide:['上下推滑','轻点换向'],meter:'档位',sliders:['磁吸力度','滑行惯性'],twist:.234,plane:.41,pitch:.53,focus:.195,zoom:1.04},
  {name:'双稳拨杆',code:'LATCH',guide:['左右拨动','轻点切换'],meter:'开关',sliders:['拨动阻力','回弹幅度'],twist:-.13,plane:.47,pitch:.604,focus:.236,zoom:.966},
  {name:'弹簧拉栓',code:'COIL',guide:['下拉蓄力','松手回弹'],meter:'拉力',sliders:['弹簧力度','回弹幅度'],twist:-.174,plane:.424,pitch:.49,focus:.168,zoom:.894},
  {name:'翻转泡泡',code:'POP',guide:['轻按翻转','划过连按'],meter:'已按下',sliders:['按压力度','回弹幅度'],twist:.116,plane:.33,pitch:.478,focus:.18,zoom:.957}
]
export const BUBBLES = [[0,0],...Array.from({length:6},(_,n)=>[.598*Math.sin(n*Math.PI/3),-.598*Math.cos(n*Math.PI/3)])]
export const BUBBLE_R=.248
export const SLOT=.235
export const fmtStop=n=>[2,2.2,2.5,2.8,3.2,3.5,4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16][18-Math.abs(((n+6)%36+36)%36-18)]

