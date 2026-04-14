#!/bin/bash
set -e

echo "========================================="
echo " 出价管理系统 一键部署脚本"
echo "========================================="

# 1. 安装依赖
echo "[1/5] 安装 Node 依赖..."
npm install

# 2. 创建日志目录
echo "[2/5] 创建日志目录..."
mkdir -p logs

# 3. 创建 web/dist 目录（直接用单文件 HTML，不需要构建）
echo "[3/5] 部署前端文件..."
mkdir -p web/dist
cp web/index.html web/dist/index.html

# 4. 启动 PM2 进程
echo "[4/5] 启动 PM2 进程..."
pm2 delete bid 2>/dev/null || true
pm2 delete bid-server 2>/dev/null || true
pm2 start ecosystem.config.js

# 5. 保存 PM2 配置（开机自启）
echo "[5/5] 保存 PM2 配置..."
pm2 save

echo ""
echo "========================================="
echo " 部署完成！"
echo ""
echo " 管理页面访问地址："
echo "   http://$(hostname -I | awk '{print $1}'):3001"
echo ""
echo " 默认密码：your_password_here"
echo " 请在 server.js 中修改 ADMIN_PASSWORD"
echo ""
echo " PM2 进程状态："
pm2 list
echo "========================================="
