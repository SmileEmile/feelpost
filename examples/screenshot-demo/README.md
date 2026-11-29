# FeelPost Screenshot Demo

一个可直接启动的 Spring Boot 示例项目，用于 FeelPost 的源码扫描、接口调试和截图演示。

## 环境要求

- JDK 17+
- Maven 3.8+

## 启动

```bash
cd examples/screenshot-demo
mvn spring-boot:run
```

或者先打包再运行：

```bash
mvn clean package
java -jar target/screen-demo-1.0.0.jar
```

默认地址：

```text
http://localhost:8080
```

FeelPost demo 的「本地」环境默认也是这个地址。

## 接口

```text
GET    /api/health
GET    /api/users
GET    /api/users/{id}
POST   /api/users
PUT    /api/users/{id}
DELETE /api/users/{id}
GET    /api/orders
GET    /api/orders/{orderNo}
POST   /api/orders
PATCH  /api/orders/{orderNo}/status
GET    /api/alarms/recent
POST   /api/alarms/{alarmId}/ack
GET    /api/alarms/summary
```

示例请求：

```bash
curl http://localhost:8080/api/health

curl "http://localhost:8080/api/users?keyword=林&page=1&size=20"

curl "http://localhost:8080/api/orders?status=PAID&page=1&size=20"

curl -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerId":"C-2088","items":[{"skuId":"SKU-001","quantity":2}],"remark":"demo"}'
```

## 说明

项目使用内存中的演示数据，不连接数据库。重启后数据会恢复为初始示例。
