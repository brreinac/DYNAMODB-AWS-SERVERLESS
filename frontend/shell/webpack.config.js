const HtmlWebpackPlugin = require('html-webpack-plugin');
const { container, DefinePlugin } = require('webpack');
const path = require('path');

const FRONTEND_BASE_URL =
  process.env.FRONTEND_BASE_URL ??
  'http://localhost:3000';

const API_BASE_URL =
  process.env.API_BASE_URL ??
  'http://localhost:3004';

module.exports = {
  entry: './src/index.tsx',

  mode: 'development',

  devtool: 'source-map',

  devServer: {
    port: 3000,
    historyApiFallback: true,
  },

  output: {
    publicPath: 'auto',
    clean: true,
    uniqueName: 'purchase-approval-shell',
  },

  resolve: {
    extensions: ['.ts', '.tsx', '.js'],
    alias: {
      '@shared': path.resolve(__dirname, '../shared/src'),
    },
  },

  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
    ],
  },

  plugins: [
    new container.ModuleFederationPlugin({
      name: 'shell',

      remotes: {
        purchaseRequest: `purchaseRequest@${FRONTEND_BASE_URL}/purchase-request/remoteEntry.js`,
        requestDashboard: `requestDashboard@${FRONTEND_BASE_URL}/request-dashboard/remoteEntry.js`,
        approval: `approval@${FRONTEND_BASE_URL}/approval/remoteEntry.js`,
      },

      shared: {
        react: {
          singleton: true,
          requiredVersion: false,
          eager: true,
        },
        'react-dom': {
          singleton: true,
          requiredVersion: false,
          eager: true,
        },
        'react-router-dom': {
          singleton: true,
          requiredVersion: false,
          eager: true,
        },
        'react/jsx-runtime': {
          singleton: true,
          requiredVersion: false,
          eager: true,
        },
      }
    }),

    new HtmlWebpackPlugin({
      template: './src/index.html',
    }),

    new DefinePlugin({
      'process.env.API_BASE_URL': JSON.stringify(API_BASE_URL),
    }),
  ],
};