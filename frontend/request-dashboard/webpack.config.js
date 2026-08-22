const HtmlWebpackPlugin = require('html-webpack-plugin');
const { container, DefinePlugin } = require('webpack');
const path = require('path');

const API_BASE_URL =
  process.env.API_BASE_URL ?? 'http://localhost:3004';

module.exports = {
  entry: './src/index.tsx',

  mode: 'development',

  devtool: 'source-map',

  devServer: {
    port: 3002,
    historyApiFallback: true,
  },

  output: {
    publicPath: 'auto',
    clean: true,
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
      name: 'requestDashboard',

      filename: 'remoteEntry.js',

      exposes: {
        './DashboardApp': './src/DashboardApp',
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