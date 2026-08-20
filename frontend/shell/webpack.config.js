const HtmlWebpackPlugin = require('html-webpack-plugin');
const { container, DefinePlugin } = require('webpack');
const path = require('path');

module.exports = {
  entry: './src/index.tsx', mode: 'development', devtool: 'source-map',
  devServer: { port: 3000, historyApiFallback: true },
  output: { publicPath: 'auto', clean: true },
  resolve: { extensions: ['.ts', '.tsx', '.js'], alias: { '@shared': path.resolve(__dirname, '../shared/src') } },
  module: { rules: [{ test: /\.tsx?$/, use: 'ts-loader', exclude: /node_modules/ }] },
  plugins: [new container.ModuleFederationPlugin({
    name: 'shell',
    remotes: {
      purchaseRequest: 'purchaseRequest@http://localhost:3001/remoteEntry.js',
      requestDashboard: 'requestDashboard@http://localhost:3002/remoteEntry.js',
      approval: 'approval@http://localhost:3003/remoteEntry.js',
    },
    shared: { react: { singleton: true, requiredVersion: false }, 'react-dom': { singleton: true, requiredVersion: false }, 'react-router-dom': { singleton: true, requiredVersion: false } },
  }), new HtmlWebpackPlugin({ template: './src/index.html' }), new DefinePlugin({ 'process.env.API_BASE_URL': JSON.stringify(process.env.API_BASE_URL ?? 'http://localhost:3004') })],
};
