'use strict';

const { ResourceNotFoundError, InternalError, InvalidQuery, InvalidBody } = require('./errors');
const { brokerApi } = require('./services/broker_amqp/index');
const { v4: uuidv4 } = require('uuid');
const config = require('config');
const brokerFc = require('../BrokerFactory');
const aRetry = require('async-retry');
const retry = require('./retry');
const { SingleEndpointApiClient, MultipleEndpointApiClient, ApiError, ApiClient } = require('./services/http_api/');

const start = () => {

  process.env.NODE_ENV = process.env.NODE_ENV || 'development';

  const config = require('config');
  const Koa = require('koa');
  const Router = require('koa-router');
  const http = require('http');

  const app = new Koa();
  const auth = require('./middleware/authorize');
  app.use( auth );
  const validate = require('./middleware/validateRequest');
  app.use( validate );
  const bodyParser = require('koa-bodyparser');
  app.use(bodyParser());
  let router = new Router();

  const defServices = Object.keys(config.defererServices);
  defServices.forEach( serviceName => {
    const service = config.defererServices[serviceName];
    router.get('/'+serviceName, async (ctx) => {
  
      const messageId = uuidv4();
      const msg = {
        body: ctx.request.body, 
        params: { query: ctx.request.query, path: ctx.request.params }, 
        tracking: {"msgUUID": messageId}
      };
      
      const pubStatus = await queueMessage( msg, serviceName + "-exch", [serviceName + "-queue"]);
  
      if (pubStatus){
        ctx.body = msg.tracking;
      } else {
        ctx.body = { error: 'Hubo un error en la pasarela de mensajes. Vuelva a intentar'};
        ctx.status = 501;
      }
    });
  });

  const syncServices = Object.keys(config.syncServices);
  syncServices.forEach( serviceName => {
    const service = config.syncServices[serviceName];
    router.get('/'+serviceName, async (ctx) => {

      const authClient = new SingleEndpointApiClient( {responseType: 'json'});
      const authHeadersFn = getAuthHeaders( service, authClient);

      const apiClientOptions = {
        responseType: 'json', 
        withCredentials: true, 
      };

      try{
        const authHeaders = await authHeadersFn();
        apiClientOptions["headers"] = authHeaders.data.authHeaders;
      } catch ( e ) {
        console.log("Error getting auth headers \n");
        console.log( e );
        return;
      }

      const apiClient = new SingleEndpointApiClient( apiClientOptions);
      const httpReqFn = apiClient.getRequest('get', service.resendTo);
      const retryFn = retry( httpReqFn, authHeadersFn, apiClient);

      try{
        ctx.body = await retryFn( ctx.request.body, ctx.request.query, ctx.request.params);
      } catch(e) {
        console.log( "\nError getting auth response from "+ serviceName +"\n");
        ctx.body = { error: "Hubo un error en el procesamiento de la solicitud. Vuelva a intentar"};
        ctx.status = e.status;
      }
    });
  });

  const getAuthHeaders = ( service, authClient) => async ( renew = false) => {

    const renewQuery = (renew ? ["?", "renew=true"].join(""): ""); 
    try{
      return await authClient.getRequest( 'get', service.authHeadersEndpoint + renewQuery)();
    } catch ( e ) {
      console.log("Error getting auth headers \n" );
      console.log( e );
      throw e;
    }
  }
  
  async function queueMessage( msg, exchangeName, queues){

    brokerFc.init(config.messageBroker);
    const brokerConFn  = brokerFc.getBrokerConnection();
    try{
      await brokerApi.initChannel( await brokerConFn());
    } catch ( e ) {
      console.log("Error in channel initialization \n" );
      console.log( e );
      return 0;
    }

    try{
      await brokerApi.bindExchangeQueues(exchangeName, queues)();
      return await brokerApi.publish( exchangeName)( msg );
    } catch ( e ){
      console.log("Error in channel publishing message \n" );
      console.log( e );
      return 0;
    } 
  }

  app.use( router.routes());

  http.createServer(app.callback()).listen(config.port, function () {
    console.log('Listening on port '+ config.port +' in '+ process.env.NODE_ENV +' mode');
  });

  return app;
};

module.exports = start();
