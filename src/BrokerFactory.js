const {brokerApi} = require( "./server/services/broker_amqp");

class BrokerFactory {

  constructor() {
    this.instance = null;
    this.connectionsFn = {};
  }

  static getInstance( ) {
    if (!this.instance) {
      this.instance = new BrokerFactory();
    }

    return this.instance;
  }

  init( servicesData ){

    try{
      this.connectionsFn = brokerApi.getConnection( servicesData.hostURL, servicesData.user, servicesData.pass);
    } catch ( e ){
      console.log("Error getting broker connection");
      throw e;
    } 
  }

  getBrokerConnection(){
    return this.connectionsFn;
  }
}

module.exports = BrokerFactory.getInstance();